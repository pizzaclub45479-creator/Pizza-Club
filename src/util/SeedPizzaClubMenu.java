package util;

import api.SimpleJson;
import dao.MenuDAO;
import java.util.ArrayList;
import java.util.List;

public final class SeedPizzaClubMenu {
    private SeedPizzaClubMenu() {
    }

    public static void installMenus() {
        new MenuDAO().installPizzaClubMenus(payload());
    }

    private static String payload() {
        List<String> regular = new ArrayList<>();
        List<String> offers = new ArrayList<>();

        addPizza(regular, "Tikka", 549, 949, 1349, 1749);
        addPizza(regular, "Tandoori", 549, 949, 1349, 1749);
        addPizza(regular, "Achari", 549, 949, 1349, 1749);
        addPizza(regular, "BBQ", 549, 949, 1349, 1749);
        addPizza(regular, "Vegetarian", 499, 749, 1149, 1349);
        addPizza(regular, "Pepperoni", 699, 1099, 1499, 1799);
        addPizza(regular, "Fajita", 699, 1099, 1499, 1799);
        addPizza(regular, "Hot & Spicy", 649, 1049, 1449, 1799);
        addPizza(regular, "Malai Boti", 649, 1049, 1449, 1849);

        addPizza(regular, "Seekh Kebab", "Pizza Club Special", 849, 1249, 1649, 2049);
        addPizza(regular, "Crown Crust", "Pizza Club Special", 799, 1199, 1599, 1999);
        addPizza(regular, "Double Crust", "Pizza Club Special", 799, 1199, 1599, 1999);
        addPizza(regular, "Chicken Crust", "Pizza Club Special", 799, 1199, 1599, 1999);

        add(regular, "5 pc", "Hot Wings", "", 249);
        add(regular, "10 pc", "Hot Wings", "", 449);
        add(regular, "5 pc", "Chicken Nuggets", "", 249);
        add(regular, "10 pc", "Chicken Nuggets", "", 449);

        addItems(regular, "Burger", new String[][]{
            {"Zinger Burger", "279"}, {"Zinger Cheese Burger", "329"}, {"Chicken Burger", "199"},
            {"Chicken Cheese Burger", "249"}, {"Tikka Burger", "249"}, {"Patty Burger", "249"},
            {"Beef Burger", "399"}, {"Grill Burger", "499"}, {"Tower Burger", "499"},
            {"Double Digger Burger", "499"}
        });
        addItems(regular, "Shawarma", new String[][]{
            {"Zinger Shawarma", "199"}, {"Zinger Cheese Shawarma", "249"},
            {"Chicken Shawarma", "149"}, {"Chicken Cheese Shawarma", "199"}
        });
        addItems(regular, "Afghani Wraps", new String[][]{
            {"Chicken Wrap", "349"}, {"Chicken Cheese Wrap", "399"},
            {"Zinger Wrap", "499"}, {"Zinger Cheese Wrap", "549"}
        });
        addVariants(regular, "Crunchy Pasta", "Pasta", new String[]{"F1", "F2"}, new int[]{499, 599});
        addVariants(regular, "Creamy Pasta", "Pasta", new String[]{"F1", "F2"}, new int[]{499, 599});
        addVariants(regular, "Fettuccine Pasta", "Pasta", new String[]{"F1", "F2"}, new int[]{499, 599});
        addVariants(regular, "Alfredo Pasta", "Pasta", new String[]{"F1", "F2"}, new int[]{499, 599});
        addVariants(regular, "Mac & Cheese", "Pasta", new String[]{"F1", "F2"}, new int[]{499, 599});
        addVariants(regular, "Pizza Club Special Fries", "Fries", new String[]{"Regular", "Large", "Jumbo"}, new int[]{169, 249, 349});
        addVariants(regular, "Loaded Fries", "Fries", new String[]{"Regular", "Large"}, new int[]{349, 499});
        addVariants(regular, "Pizza Fries", "Fries", new String[]{"Regular", "Large"}, new int[]{399, 549});
        add(regular, "Coffee", "Drinks", "", 280);
        add(regular, "Pizza Club Special Ice Cream", "Desserts", "", 100);

        for (String flavor : new String[]{"Tikka", "Tandoori", "Achari", "BBQ", "Vegetarian",
                "Pepperoni", "Fajita", "Hot & Spicy", "Malai Boti"}) {
            addVariants(offers, flavor, "Pizza", new String[]{"Small", "Medium", "Large"}, new int[]{449, 699, 1049});
        }
        add(offers, "Student Deal - 5 Small Pizzas, Regular Fries & 1 L Drink", "Deals", "", 2499);
        add(offers, "Family Deal - 2 Large Pizzas, Jumbo Fries & 1.5 L Drink", "Deals", "", 2499);
        addItems(offers, "Burger", new String[][]{
            {"Zinger Burger", "199"}, {"Zinger Cheese Burger", "249"},
            {"Chicken Burger", "149"}, {"Chicken Cheese Burger", "199"}
        });
        add(offers, "Student Deal - 5 Zinger Burgers & 1 L Drink", "Deals", "", 1099);
        add(offers, "Student Deal - 5 Chicken Burgers & 1 L Drink", "Deals", "", 849);
        addItems(offers, "Shawarma", new String[][]{
            {"Zinger Shawarma", "149"}, {"Zinger Cheese Shawarma", "199"},
            {"Chicken Shawarma", "119"}, {"Chicken Cheese Shawarma", "169"}
        });
        add(offers, "Friends Deal - 5 Zinger Shawarmas, Regular Fries & 1 L Drink", "Deals", "", 999);
        add(offers, "Special Dip Sauce", "Extras", "", 50);
        add(offers, "Extra Topping", "Extras", "", 150);

        return "{\"regular\":" + array(regular) + ",\"offers\":" + array(offers) + "}";
    }

    private static void addPizza(List<String> items, String name, int small, int medium, int large, int xl) {
        addPizza(items, name, "Pizza", small, medium, large, xl);
    }

    private static void addPizza(List<String> items, String name, String category, int small, int medium, int large, int xl) {
        add(items, name, category, "Small", small);
        add(items, name, category, "Medium", medium);
        add(items, name, category, "Large", large);
        add(items, name, category, "XL", xl);
    }

    private static void addItems(List<String> items, String category, String[][] rows) {
        for (String[] row : rows) add(items, row[0], category, "", Integer.parseInt(row[1]));
    }

    private static void addVariants(List<String> items, String name, String category, String[] sizes, int[] prices) {
        for (int i = 0; i < sizes.length; i++) add(items, name, category, sizes[i], prices[i]);
    }

    private static void add(List<String> items, String name, String category, String size, int price) {
        items.add("{\"name\":\"" + SimpleJson.escape(name) + "\",\"category\":\""
            + SimpleJson.escape(category) + "\",\"size\":\"" + SimpleJson.escape(size)
            + "\",\"price\":" + price + ",\"active\":true}");
    }

    private static String array(List<String> items) {
        return "[" + String.join(",", items) + "]";
    }
}
