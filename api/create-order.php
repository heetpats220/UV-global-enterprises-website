<?php
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJson(405, ['success' => false, 'message' => 'Method not allowed.']);
}

$input = readJsonBody();
$items = $input['items'] ?? [];
$customer = $input['customer'] ?? [];

if (!is_array($items) || count($items) === 0) {
    sendJson(400, ['success' => false, 'message' => 'Cart is empty.']);
}

$requiredFields = ['firstName', 'lastName', 'email', 'mobile', 'country', 'address', 'city', 'state', 'pincode'];
$cleanCustomer = [];
foreach ($requiredFields as $field) {
    $val = trim((string) ($customer[$field] ?? ''));
    if ($val === '') {
        sendJson(400, ['success' => false, 'message' => "Missing required field: {$field}."]);
    }
    $cleanCustomer[$field] = $val;
}

if (!filter_var($cleanCustomer['email'], FILTER_VALIDATE_EMAIL)) {
    sendJson(400, ['success' => false, 'message' => 'Please enter a valid email address.']);
}

$requestedQuantities = [];
foreach ($items as $entry) {
    $slug = trim((string) ($entry['id'] ?? ''));
    $qty = (int) ($entry['qty'] ?? 0);
    if ($slug === '' || $qty < 1) {
        sendJson(400, ['success' => false, 'message' => 'Invalid cart item or quantity.']);
    }
    $requestedQuantities[$slug] = ($requestedQuantities[$slug] ?? 0) + $qty;
}

$config = loadAppConfig();

try {
    $pdo = getDbConnection($config);

    $placeholders = implode(',', array_fill(0, count($requestedQuantities), '?'));
    $prodStmt = $pdo->prepare(
        "SELECT id, slug, name, price, currency FROM products WHERE is_active = 1 AND slug IN ({$placeholders})"
    );
    $prodStmt->execute(array_keys($requestedQuantities));
    $dbProducts = $prodStmt->fetchAll();

    $productsBySlug = [];
    foreach ($dbProducts as $row) {
        $productsBySlug[$row['slug']] = $row;
    }

    $orderLines = [];
    $totalAmount = 0.0;
    foreach ($requestedQuantities as $slug => $qty) {
        if (!isset($productsBySlug[$slug])) {
            sendJson(400, ['success' => false, 'message' => "Unknown or inactive product: {$slug}."]);
        }
        $product = $productsBySlug[$slug];
        $unitPrice = (float) $product['price'];
        if ($unitPrice <= 0) {
            sendJson(400, [
                'success' => false,
                'message' => "Price is not configured yet for {$product['name']}.",
            ]);
        }
        $lineTotal = round($unitPrice * $qty, 2);
        $totalAmount += $lineTotal;
        $orderLines[] = [
            'product_id' => (int) $product['id'],
            'slug' => $product['slug'],
            'name' => $product['name'],
            'unit_price' => $unitPrice,
            'qty' => $qty,
            'line_total' => $lineTotal,
        ];
    }

    $totalAmount = round($totalAmount, 2);
    $amountPaise = (int) round($totalAmount * 100);
    if ($amountPaise < 100) {
        sendJson(400, ['success' => false, 'message' => 'Minimum payable amount is ₹1.00.']);
    }

    $fullName = $cleanCustomer['firstName'] . ' ' . $cleanCustomer['lastName'];
    $receipt = 'uv_' . date('YmdHis') . '_' . bin2hex(random_bytes(3));

    $pdo->beginTransaction();

    $custStmt = $pdo->prepare(
        'INSERT INTO customers (first_name, last_name, email, mobile, country, address, city, state, pincode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           id = LAST_INSERT_ID(id),
           first_name = VALUES(first_name),
           last_name = VALUES(last_name),
           mobile = VALUES(mobile),
           country = VALUES(country),
           address = VALUES(address),
           city = VALUES(city),
           state = VALUES(state),
           pincode = VALUES(pincode)'
    );
    $custStmt->execute([
        $cleanCustomer['firstName'],
        $cleanCustomer['lastName'],
        $cleanCustomer['email'],
        $cleanCustomer['mobile'],
        $cleanCustomer['country'],
        $cleanCustomer['address'],
        $cleanCustomer['city'],
        $cleanCustomer['state'],
        $cleanCustomer['pincode'],
    ]);
    $customerId = (int) $pdo->lastInsertId();

    $orderStmt = $pdo->prepare(
        'INSERT INTO orders (
            receipt, customer_id, customer_name, customer_email, customer_mobile,
            shipping_country, shipping_address, shipping_city, shipping_state, shipping_pincode,
            total_amount, currency, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $orderStmt->execute([
        $receipt,
        $customerId,
        $fullName,
        $cleanCustomer['email'],
        $cleanCustomer['mobile'],
        $cleanCustomer['country'],
        $cleanCustomer['address'],
        $cleanCustomer['city'],
        $cleanCustomer['state'],
        $cleanCustomer['pincode'],
        $totalAmount,
        'INR',
        'created',
    ]);
    $localOrderId = (int) $pdo->lastInsertId();

    $itemStmt = $pdo->prepare(
        'INSERT INTO order_items (order_id, product_id, product_slug, product_name, unit_price, qty, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    foreach ($orderLines as $line) {
        $itemStmt->execute([
            $localOrderId,
            $line['product_id'],
            $line['slug'],
            $line['name'],
            $line['unit_price'],
            $line['qty'],
            $line['line_total'],
        ]);
    }

    $rpOrder = razorpayRequest('POST', 'orders', $config, [
        'amount' => $amountPaise,
        'currency' => 'INR',
        'receipt' => $receipt,
        'notes' => [
            'local_order_id' => (string) $localOrderId,
            'customer_id' => (string) $customerId,
            'customer_name' => $fullName,
        ],
    ]);

    $razorpayOrderId = $rpOrder['id'];

    $updOrderStmt = $pdo->prepare('UPDATE orders SET razorpay_order_id = ? WHERE id = ?');
    $updOrderStmt->execute([$razorpayOrderId, $localOrderId]);

    $payStmt = $pdo->prepare(
        'INSERT INTO payments (
            order_id, customer_id, customer_name, customer_mobile,
            razorpay_order_id, amount, currency, success, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)'
    );
    $payStmt->execute([
        $localOrderId,
        $customerId,
        $fullName,
        $cleanCustomer['mobile'],
        $razorpayOrderId,
        $totalAmount,
        'INR',
        'pending',
    ]);

    $pdo->commit();

    sendJson(200, [
        'success' => true,
        'keyId' => $config['razorpay']['key_id'],
        'orderId' => $razorpayOrderId,
        'localOrderId' => $localOrderId,
        'customerId' => $customerId,
        'receipt' => $receipt,
        'amountPaise' => $amountPaise,
        'amount' => $totalAmount,
        'currency' => 'INR',
    ]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    sendJson(500, ['success' => false, 'message' => 'Could not initialize order: ' . $e->getMessage()]);
}
