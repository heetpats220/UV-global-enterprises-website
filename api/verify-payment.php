<?php
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJson(405, ['success' => false, 'message' => 'Method not allowed.']);
}

$input = readJsonBody();
$razorpayOrderId = trim((string) ($input['razorpay_order_id'] ?? ''));
$razorpayPaymentId = trim((string) ($input['razorpay_payment_id'] ?? ''));
$razorpaySignature = trim((string) ($input['razorpay_signature'] ?? ''));
$reportedStatus = trim((string) ($input['status'] ?? ''));
$errorReason = trim((string) ($input['error_reason'] ?? ''));

if ($razorpayOrderId === '') {
    sendJson(400, ['success' => false, 'message' => 'Missing Razorpay order ID.']);
}

$config = loadAppConfig();

try {
    $pdo = getDbConnection($config);

    if ($reportedStatus === 'failed') {
        $result = recordPaymentOutcome(
            $pdo,
            $razorpayOrderId,
            $razorpayPaymentId !== '' ? $razorpayPaymentId : null,
            null,
            false,
            null,
            $errorReason !== '' ? $errorReason : 'Payment failed in checkout.'
        );

        sendJson($result['found'] ? 200 : 404, [
            'success' => false,
            'message' => $errorReason !== '' ? $errorReason : 'Payment failed.',
        ]);
    }

    if ($razorpayPaymentId === '' || $razorpaySignature === '') {
        sendJson(400, ['success' => false, 'message' => 'Missing Razorpay payment verification fields.']);
    }

    $keySecret = $config['razorpay']['key_secret'] ?? '';
    $expectedSignature = hash_hmac('sha256', $razorpayOrderId . '|' . $razorpayPaymentId, $keySecret);
    $isSignatureValid = hash_equals($expectedSignature, $razorpaySignature);

    if (!$isSignatureValid) {
        recordPaymentOutcome(
            $pdo,
            $razorpayOrderId,
            $razorpayPaymentId,
            $razorpaySignature,
            false,
            null,
            'Invalid Razorpay signature.'
        );
        sendJson(400, ['success' => false, 'message' => 'Payment signature verification failed.']);
    }

    $paymentMethod = null;
    try {
        $rpPayment = razorpayRequest('GET', 'payments/' . urlencode($razorpayPaymentId), $config);
        $paymentMethod = $rpPayment['method'] ?? null;
    } catch (Throwable $ignored) {
        $paymentMethod = null;
    }

    $outcome = recordPaymentOutcome(
        $pdo,
        $razorpayOrderId,
        $razorpayPaymentId,
        $razorpaySignature,
        true,
        $paymentMethod,
        null
    );

    if (!$outcome['found']) {
        sendJson(404, ['success' => false, 'message' => 'Matching order not found.']);
    }

    sendJson(200, [
        'success' => true,
        'paymentId' => $razorpayPaymentId,
        'orderId' => $razorpayOrderId,
        'localOrderId' => $outcome['localOrderId'],
        'customerId' => $outcome['customerId'],
        'paidAt' => $outcome['paidAt'],
    ]);
} catch (Throwable $e) {
    sendJson(500, ['success' => false, 'message' => 'Payment verification error: ' . $e->getMessage()]);
}
