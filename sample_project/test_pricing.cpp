#include <iostream>
#include <cmath>
#include <stdexcept>

double applyDiscount(double amount, double discountRate);
double calculateTotal(double subtotal, double discountRate);

bool approxEqual(double a, double b, double eps = 0.01) {
    return std::fabs(a - b) < eps;
}

int main() {
    int failures = 0;

    // Test 1: applyDiscount basic
    double d1 = applyDiscount(100.0, 0.20);
    if (approxEqual(d1, 80.0)) {
        std::cout << "PASS: test_apply_discount_20_percent\n";
    } else {
        std::cout << "FAIL: test_apply_discount_20_percent (expected 80.0, got " << d1 << ")\n";
        failures++;
    }

    // Test 2: calculateTotal with no discount
    double t1 = calculateTotal(100.0, 0.0);
    if (approxEqual(t1, 108.0)) {
        std::cout << "PASS: test_calculate_total_no_discount\n";
    } else {
        std::cout << "FAIL: test_calculate_total_no_discount (expected 108.0, got " << t1 << ")\n";
        failures++;
    }

    // Test 3: calculateTotal with 10% discount (100 * 0.9 * 1.08 = 97.20)
    double t2 = calculateTotal(100.0, 0.10);
    if (approxEqual(t2, 97.20)) {
        std::cout << "PASS: test_calculate_total_with_discount\n";
    } else {
        std::cout << "FAIL: test_calculate_total_with_discount (expected 97.20, got " << t2 << ")\n";
        failures++;
    }

    return failures > 0 ? 1 : 0;
}
