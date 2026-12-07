#include <vector>
#include <string>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double calculateSubtotal(const std::vector<CartItem>& items) {
    double subtotal = 0.0;
    for (const auto& item : items) {
        if (item.price > 0 && item.quantity > 0) {
            subtotal += item.price * item.quantity;
        }
    }
    return subtotal;
}
