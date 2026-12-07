#include <iostream>
#include <vector>
#include <string>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

std::string generateOrderSummary(const std::string& customerName, const std::vector<CartItem>& items, double discountRate);

int main() {
    std::vector<CartItem> cart = {
        {"Mechanical Keyboard", 120.0, 1},
        {"USB-C Hub", 40.0, 2}
    };
    std::cout << generateOrderSummary("Alice", cart, 0.10) << std::endl;
    return 0;
}
