<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'order_id',
        'user_id',
        'gateway',
        'gateway_order_id',
        'gateway_payment_id',
        'gateway_signature',
        'method',
        'amount',
        'currency',
        'status',
        'payload',
        'checkout_data',
        'cart_snapshot',
    ];

    protected $casts = [
        'payload' => 'array',
        'checkout_data' => 'array',
        'cart_snapshot' => 'array',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
