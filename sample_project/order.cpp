#include <vector>
#include <string>
#include <sstream>
#include <iomanip>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double checkout(const std::vector<CartItem>& items, double discountRate);

std::string generateOrderSummary(const std::string& customerName, const std::vector<CartItem>& items, double discountRate) {
    double finalTotal = checkout(items, discountRate);
    std::ostringstream oss;
    oss << "Order for " << customerName << " | Items: " << items.size()
        << " | Total: $" << std::fixed << std::setprecision(2) << finalTotal;
    return oss.str();
}
