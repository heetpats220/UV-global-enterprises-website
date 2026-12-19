<?php
/**
 * Shared JSON, Razorpay HTTP, and payment-persistence helpers.
 */

function sendJson(int $statusCode, array $payload): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendJson(400, ['success' => false, 'message' => 'Invalid JSON request body.']);
    }

    return $decoded;
}

function loadAppConfig(): array
{
    $configPath = __DIR__ . '/config.php';
    if (!file_exists($configPath)) {
        sendJson(500, ['success' => false, 'message' => 'Server configuration file missing.']);
    }

    return require $configPath;
}

function razorpayRequest(string $method, string $endpoint, array $config, ?array $body = null): array
{
    $keyId = $config['razorpay']['key_id'] ?? '';
    $keySecret = $config['razorpay']['key_secret'] ?? '';

    if ($keyId === '' || strpos($keyId, 'REPLACE_WITH') !== false || $keySecret === '' || strpos($keySecret, 'REPLACE_WITH') !== false) {
        sendJson(500, [
            'success' => false,
            'message' => 'Razorpay API keys are not configured in api/config.php.',
        ]);
    }

    $url = 'https://api.razorpay.com/v1/' . ltrim($endpoint, '/');
    $ch = curl_init($url);
    $options = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_USERPWD => $keyId . ':' . $keySecret,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    ];

    if ($body !== null) {
        $options[CURLOPT_POSTFIELDS] = json_encode($body);
    }

    curl_setopt_array($ch, $options);
    $responseBody = curl_exec($ch);
    $curlError = curl_error($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($responseBody === false) {
        sendJson(502, ['success' => false, 'message' => 'Razorpay connection failed: ' . $curlError]);
    }

    $data = json_decode($responseBody, true);
    if ($httpCode < 200 || $httpCode >= 300 || !is_array($data)) {
        $errorMsg = $data['error']['description'] ?? 'Razorpay API request failed.';
        sendJson(502, ['success' => false, 'message' => $errorMsg]);
    }

    return $data;
}

function recordPaymentOutcome(
    PDO $pdo,
    string $razorpayOrderId,
    ?string $razorpayPaymentId,
    ?string $signature,
    bool $isSuccess,
    ?string $paymentMethod = null,
    ?string $errorReason = null
): array {
    $pdo->beginTransaction();

    try {
        $orderStmt = $pdo->prepare(
            'SELECT id, customer_id, status FROM orders WHERE razorpay_order_id = ? LIMIT 1 FOR UPDATE'
        );
        $orderStmt->execute([$razorpayOrderId]);
        $order = $orderStmt->fetch();

        if (!$order) {
            $pdo->rollBack();
            return ['found' => false];
        }

        $paidAt = $isSuccess ? date('Y-m-d H:i:s') : null;
        $paymentStatus = $isSuccess ? 'captured' : 'failed';
        $orderStatus = $isSuccess ? 'paid' : ($order['status'] === 'paid' ? 'paid' : 'failed');

        $payStmt = $pdo->prepare(
            'UPDATE payments
             SET razorpay_payment_id = COALESCE(?, razorpay_payment_id),
                 razorpay_signature = COALESCE(?, razorpay_signature),
                 payment_method = COALESCE(?, payment_method),
                 success = ?,
                 status = ?,
                 error_reason = ?,
                 paid_at = COALESCE(?, paid_at)
             WHERE razorpay_order_id = ?'
        );
        $payStmt->execute([
            $razorpayPaymentId,
            $signature,
            $paymentMethod,
            $isSuccess ? 1 : 0,
            $paymentStatus,
            $isSuccess ? null : $errorReason,
            $paidAt,
            $razorpayOrderId,
        ]);

        $updOrderStmt = $pdo->prepare('UPDATE orders SET status = ? WHERE id = ?');
        $updOrderStmt->execute([$orderStatus, $order['id']]);

        $pdo->commit();

        return [
            'found' => true,
            'localOrderId' => (int) $order['id'],
            'customerId' => (int) $order['customer_id'],
            'paidAt' => $paidAt,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}
