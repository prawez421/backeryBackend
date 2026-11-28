<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\VendorController;
use App\Http\Controllers\UnitController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\SubCategoryController;
use App\Http\Controllers\AttributeController;
use App\Http\Controllers\AttributeValueController;
use App\Http\Controllers\BranchController;
use App\Http\Controllers\BrandController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\AccountController;
use App\Http\Controllers\PincodeController;


// public
use App\Http\Controllers\MenuProductController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\UpiCheckoutController;
use App\Http\Controllers\UpiPaymentSettingController;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Register
Route::post('/register', [AuthController::class, 'register']);

// Login
Route::post('/login', [AuthController::class, 'login']);

// Branches
Route::apiResource('branches', BranchController::class);

// Protected Routes
Route::middleware('auth:sanctum')->group(function () {

    // Logged-in User Details
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // Vendor CRUD Routes
    Route::apiResource('vendors', VendorController::class);
    // Units CRUD Routes
    Route::apiResource('units', UnitController::class);
    // Pincode CRUD Routes
    Route::apiResource('pincodes', PincodeController::class);
    // Category CRUD Routes
    Route::apiResource('categories', CategoryController::class);
    // Sub-Category CRUD Routes
    Route::apiResource('sub-categories', SubCategoryController::class);

    // Brand Routes
    Route::get('/brands', [BrandController::class, 'index']);
    Route::post('/brands', [BrandController::class, 'store']);
    Route::get('/brands/{id}', [BrandController::class, 'show']);
    Route::post('/brands/{id}', [BrandController::class, 'update']);
    Route::delete('/brands/{id}', [BrandController::class, 'destroy']);

    // Attribute Master
    Route::apiResource('attributes', AttributeController::class);

    // Attribute Values
    Route::get('attribute-values', [AttributeValueController::class, 'index']);
    Route::get('attribute-values/{id}', [AttributeValueController::class, 'show']);
    Route::put('attribute-values/{id}', [AttributeValueController::class, 'update']);
    Route::delete('attribute-values/{id}', [AttributeValueController::class, 'destroy']);

    // Products
    Route::get('/products', [ProductController::class, 'index']);
    Route::post('/products', [ProductController::class, 'store']);
    Route::get('/products/{id}', [ProductController::class, 'show']);
    Route::post('/products/{id}', [ProductController::class, 'update']);
    Route::delete('/products/{id}', [ProductController::class, 'destroy']);

    // Purchases
    Route::get('/purchases/vendors', [PurchaseController::class, 'vendors']);
    Route::get('/purchases/products', [PurchaseController::class, 'products']);
    Route::get('/purchases', [PurchaseController::class, 'index']);
    Route::post('/purchases', [PurchaseController::class, 'store']);
    Route::get('/purchases/{id}', [PurchaseController::class, 'show']);
    Route::post('/purchases/{id}', [PurchaseController::class, 'update']);
    Route::delete('/purchases/{id}', [PurchaseController::class, 'destroy']);

    // orders
    Route::get('/orders/my', [OrderController::class, 'myOrders']);
    Route::get('/orders/inventory', [OrderController::class, 'inventoryOrders']);

    // Customer account
    Route::get('/account/profile', [AccountController::class, 'profile']);
    Route::put('/account/profile', [AccountController::class, 'updateProfile']);
    Route::put('/account/password', [AccountController::class, 'changePassword']);
    Route::get('/account/addresses', [AccountController::class, 'addresses']);
    Route::post('/account/addresses', [AccountController::class, 'storeAddress']);
    Route::put('/account/addresses/{addressId}', [AccountController::class, 'updateAddress']);
    Route::delete('/account/addresses/{addressId}', [AccountController::class, 'deleteAddress']);
    Route::get('/account/wishlist', [AccountController::class, 'wishlist']);
    Route::post('/account/wishlist', [AccountController::class, 'addWishlistItem']);
    Route::delete('/account/wishlist/{productId}', [AccountController::class, 'deleteWishlistItem']);
    Route::get('/account/payments', [AccountController::class, 'payments']);
    Route::get('/account/coupons', [AccountController::class, 'coupons']);
    Route::get('/account/reviews', [AccountController::class, 'reviews']);
    Route::post('/account/reviews', [AccountController::class, 'storeReview']);
    Route::get('/account/notifications', [AccountController::class, 'notifications']);
    Route::get('/account/support', [AccountController::class, 'supportTickets']);
    Route::post('/account/support', [AccountController::class, 'storeSupportTicket']);

    // Logout
    Route::post('/logout', [AuthController::class, 'logout']);
});

// ==================== PUBLIC API ====================

Route::get('/pincodes/check/{pincode}', [PincodeController::class, 'checkAvailability']);

// Public Website APIs
Route::get('/menu/categories', [CategoryController::class, 'publicMenuCategories']);
Route::get('/menu/sub-categories', [SubCategoryController::class, 'index']);
Route::get('/menu/products', [MenuProductController::class, 'menuproducts']);
Route::get('/menu/products/{id}', [MenuProductController::class, 'show']);

// Cart APIs (Guest + Sanctum token optional support ke liye)
Route::prefix('cart')->group(function () {
    Route::get('/', [CartController::class, 'index']);
    Route::post('/add', [CartController::class, 'addItem']);
    Route::put('/item/{itemId}', [CartController::class, 'updateQuantity']);
    Route::delete('/item/{itemId}', [CartController::class, 'removeItem']);
    Route::delete('/clear', [CartController::class, 'clear']);
});


Route::middleware('auth:sanctum')->group(function () {
    // ... baaki protected routes
    Route::post('/checkout/prepare-payment', [UpiCheckoutController::class, 'preparePayment']);
    Route::post('/payment/confirm-upi', [UpiCheckoutController::class, 'confirmUpiAndPlaceOrder']);
    Route::post('/payment/create-order', [PaymentController::class, 'createOrder']);
    Route::post('/payment/verify', [PaymentController::class, 'verifyPayment']);
});

Route::get('/payment-settings', [UpiPaymentSettingController::class, 'show']);
Route::middleware('auth:sanctum')->post('/payment-settings', [UpiPaymentSettingController::class, 'update']);