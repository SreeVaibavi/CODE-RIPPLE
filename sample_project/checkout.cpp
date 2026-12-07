#include <vector>
#include <string>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double calculateSubtotal(const std::vector<CartItem>& items);
double calculateTotal(double subtotal, double discountRate);

double checkout(const std::vector<CartItem>& items, double discountRate) {
    double subtotal = calculateSubtotal(items);
    double total = calculateTotal(subtotal, discountRate);
    return total;
}
