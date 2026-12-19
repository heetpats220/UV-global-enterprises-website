<?php
return [
    'db' => [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'uv_global_shop',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') ?: '',
    ],
    'razorpay' => [
        'key_id' => getenv('RAZORPAY_KEY_ID') ?: 'rzp_test_REPLACE_WITH_KEY_ID',
        'key_secret' => getenv('RAZORPAY_KEY_SECRET') ?: 'REPLACE_WITH_KEY_SECRET',
        'webhook_secret' => getenv('RAZORPAY_WEBHOOK_SECRET') ?: 'REPLACE_WITH_WEBHOOK_SECRET',
    ],
];
