<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $fillable = [
        'order_number',
        'user_id',
        'cart_id',
        'customer_name',
        'customer_phone',
        'customer_email',
        'address_line',
        'landmark',
        'city',
        'pincode',
        'delivery_date',
        'delivery_slot',
        'delivery_note',
        'payment_method',
        'payment_status',
        'subtotal',
        'delivery_charge',
        'discount',
        'grand_total',
        'status',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}