<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentOrderCreationTest extends TestCase
{
    use RefreshDatabase;

    public function test_order_is_created_only_after_payment_signature_is_verified(): void
    {
        $user = User::factory()->create();
        $payment = $this->createCheckoutPayment($user);
        $gatewayPaymentId = 'pay_test_123';
        $secret = 'test-secret';

        config([
            'razorpay.key' => 'rzp_test_checkout',
            'razorpay.secret' => $secret,
        ]);

        $this->assertDatabaseCount('orders', 0);

        $response = $this->actingAs($user, 'sanctum')->postJson('/api/payment/verify', [
            'payment_id' => $payment->id,
            'razorpay_order_id' => $payment->gateway_order_id,
            'razorpay_payment_id' => $gatewayPaymentId,
            'razorpay_signature' => hash_hmac(
                'sha256',
                $payment->gateway_order_id.'|'.$gatewayPaymentId,
                $secret
            ),
        ]);

        $response->assertOk()
            ->assertJsonPath('order.payment_status', 'paid')
            ->assertJsonPath('order.status', 'confirmed')
            ->assertJsonPath('order.items.0.product_name', 'Test cake');

        $orderId = $response->json('order.id');
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'order_id' => $orderId,
            'status' => 'paid',
        ]);
    }

    public function test_invalid_payment_signature_does_not_create_an_order(): void
    {
        $user = User::factory()->create();
        $payment = $this->createCheckoutPayment($user);

        config([
            'razorpay.key' => 'rzp_test_checkout',
            'razorpay.secret' => 'test-secret',
        ]);

        $this->actingAs($user, 'sanctum')->postJson('/api/payment/verify', [
            'payment_id' => $payment->id,
            'razorpay_order_id' => $payment->gateway_order_id,
            'razorpay_payment_id' => 'pay_test_invalid',
            'razorpay_signature' => 'invalid-signature',
        ])->assertUnprocessable();

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseHas('payments', [
            'id' => $payment->id,
            'order_id' => null,
            'status' => 'created',
        ]);
    }

    public function test_create_order_uses_the_razorpay_config_and_reuses_existing_gateway_order(): void
    {
        $user = User::factory()->create();
        $payment = $this->createCheckoutPayment($user);

        config([
            'razorpay.key' => 'rzp_test_checkout',
            'razorpay.secret' => 'test-secret',
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/payment/create-order', [
                'payment_id' => $payment->id,
            ])
            ->assertOk()
            ->assertJsonPath('key', 'rzp_test_checkout')
            ->assertJsonPath('razorpay_order_id', $payment->gateway_order_id);
    }

    private function createCheckoutPayment(User $user): Payment
    {
        return Payment::create([
            'user_id' => $user->id,
            'gateway' => 'razorpay',
            'gateway_order_id' => 'order_test_'.uniqid(),
            'method' => 'upi',
            'amount' => 100,
            'currency' => 'INR',
            'status' => 'created',
            'checkout_data' => [
                'customer_name' => 'Test Customer',
                'customer_phone' => '9876543210',
                'customer_email' => $user->email,
                'address_line' => '1 Test Street',
                'city' => 'Test City',
                'pincode' => '123456',
                'delivery_date' => now()->toDateString(),
                'payment_method' => 'upi',
                'subtotal' => 100,
                'delivery_charge' => 0,
                'discount' => 0,
                'grand_total' => 100,
            ],
            'cart_snapshot' => [
                [
                    'product_name' => 'Test cake',
                    'quantity' => 1,
                    'price' => 100,
                    'total' => 100,
                ],
            ],
        ]);
    }
}
