#include <algorithm>
#include <stdexcept>

double applyDiscount(double amount, double discountRate) {
    if (discountRate < 0.0 || discountRate > 1.0) {
        throw std::invalid_argument("Discount rate must be between 0.0 and 1.0");
    }
    return amount * (1.0 - discountRate);
}

double calculateTotal(double subtotal, double discountRate) {
    // Currently does not apply discountRate; only adds 8% tax
    double taxRate = 0.08;
    return subtotal * (1.0 + taxRate);
}
