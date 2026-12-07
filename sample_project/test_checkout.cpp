#include <iostream>
#include <vector>
#include <string>
#include <cmath>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double checkout(const std::vector<CartItem>& items, double discountRate);
std::string generateOrderSummary(const std::string& customerName, const std::vector<CartItem>& items, double discountRate);

bool approxEqual(double a, double b, double eps = 0.01) {
    return std::fabs(a - b) < eps;
}

int main() {
    int failures = 0;
    std::vector<CartItem> items = {
        {"Keyboard", 100.0, 1},
        {"Mouse", 50.0, 2}
    };

    // Test 1: checkout without discount (200 * 1.08 = 216.0)
    double c1 = checkout(items, 0.0);
    if (approxEqual(c1, 216.0)) {
        std::cout << "PASS: test_checkout_no_discount\n";
    } else {
        std::cout << "FAIL: test_checkout_no_discount (expected 216.0, got " << c1 << ")\n";
        failures++;
    }

    // Test 2: checkout with 10% discount (200 * 0.9 * 1.08 = 194.40)
    double c2 = checkout(items, 0.10);
    if (approxEqual(c2, 194.40)) {
        std::cout << "PASS: test_checkout_with_discount\n";
    } else {
        std::cout << "FAIL: test_checkout_with_discount (expected 194.40, got " << c2 << ")\n";
        failures++;
    }

    // Test 3: generateOrderSummary contains customer name
    std::string summary = generateOrderSummary("Bob", items, 0.0);
    if (summary.find("Bob") != std::string::npos && summary.find("216.00") != std::string::npos) {
        std::cout << "PASS: test_generate_order_summary\n";
    } else {
        std::cout << "FAIL: test_generate_order_summary (got: " << summary << ")\n";
        failures++;
    }

    return failures > 0 ? 1 : 0;
}
