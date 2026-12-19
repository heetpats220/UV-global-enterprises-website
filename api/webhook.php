<?php
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJson(405, ['success' => false, 'message' => 'Method not allowed.']);
}

$rawBody = file_get_contents('php://input');
$signatureHeader = $_SERVER['HTTP_X_RAZORPAY_SIGNATURE'] ?? '';

if ($rawBody === false || $rawBody === '' || $signatureHeader === '') {
    sendJson(400, ['success' => false, 'message' => 'Invalid webhook request.']);
}

$config = loadAppConfig();
$webhookSecret = $config['razorpay']['webhook_secret'] ?? '';
if ($webhookSecret === '' || strpos($webhookSecret, 'REPLACE_WITH') !== false) {
    sendJson(500, ['success' => false, 'message' => 'Webhook secret is not configured.']);
}

$expected = hash_hmac('sha256', $rawBody, $webhookSecret);
if (!hash_equals($expected, $signatureHeader)) {
    sendJson(400, ['success' => false, 'message' => 'Invalid webhook signature.']);
}

$event = json_decode($rawBody, true);
if (!is_array($event)) {
    sendJson(400, ['success' => false, 'message' => 'Malformed webhook payload.']);
}

$eventName = $event['event'] ?? '';
$paymentEntity = $event['payload']['payment']['entity'] ?? [];
$razorpayOrderId = $paymentEntity['order_id'] ?? '';
$razorpayPaymentId = $paymentEntity['id'] ?? null;
$paymentMethod = $paymentEntity['method'] ?? null;

if ($razorpayOrderId === '') {
    sendJson(200, ['success' => true, 'ignored' => true]);
}

try {
    $pdo = getDbConnection($config);

    if ($eventName === 'payment.captured' || $eventName === 'order.paid') {
        recordPaymentOutcome($pdo, $razorpayOrderId, $razorpayPaymentId, null, true, $paymentMethod, null);
    } elseif ($eventName === 'payment.failed') {
        $reason = $paymentEntity['error_description'] ?? ($paymentEntity['error_reason'] ?? 'Payment failed.');
        recordPaymentOutcome($pdo, $razorpayOrderId, $razorpayPaymentId, null, false, $paymentMethod, $reason);
    }

    sendJson(200, ['success' => true]);
} catch (Throwable $e) {
    sendJson(500, ['success' => false, 'message' => 'Webhook processing error: ' . $e->getMessage()]);
}
