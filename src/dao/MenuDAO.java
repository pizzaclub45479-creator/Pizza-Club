/*
 * Decompiled with CFR 0.152.
 */
package dao;

import api.ApiClient;
import api.OfflineStore;
import api.SimpleJson;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import model.MenuItem;

public class MenuDAO {
    public List<MenuItem> getAllActiveMenuItems() {
        try {
            String string = ApiClient.get("/menu/active");
            return this.parseMenuList(string);
        }
        catch (Exception exception) {
            System.err.println("Warning: Failed to fetch active menu items: " + exception.getMessage());
            return new ArrayList<MenuItem>();
        }
    }

    public List<MenuItem> getMenuItemsForMode(String mode) {
        try {
            return this.parseMenuList(ApiClient.get("/menu?mode=" + mode));
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to fetch the " + mode + " menu: " + exception.getMessage(), exception);
        }
    }

    public String getActiveMenuMode() {
        try {
            Map<String, Object> result = SimpleJson.parseObject(ApiClient.get("/menu/mode"));
            String mode = SimpleJson.getString(result, "activeMenu", "regular");
            if ("offers".equals(mode) && this.openingOffersExpired()) {
                this.setActiveMenuMode("regular");
                return "regular";
            }
            return mode;
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to fetch the active menu: " + exception.getMessage(), exception);
        }
    }

    public void setActiveMenuMode(String mode) {
        if (!"regular".equals(mode) && !"offers".equals(mode)) {
            throw new IllegalArgumentException("Menu must be regular or offers.");
        }
        if ("offers".equals(mode) && this.openingOffersExpired()) {
            throw new IllegalStateException("The 15-day opening offers ended on Dec 31, 2026.");
        }
        try {
            ApiClient.put("/menu/mode", "{\"mode\":\"" + mode + "\"}");
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to switch menus: " + exception.getMessage(), exception);
        }
    }

    private boolean openingOffersExpired() {
        return LocalDate.now(ZoneId.of("Asia/Karachi")).isAfter(LocalDate.of(2026, 12, 31));
    }

    public void installPizzaClubMenus(String catalogPayload) {
        try {
            if (ApiClient.isOfflineMode()) OfflineStore.installPizzaClubMenus(catalogPayload);
            else ApiClient.put("/menu/catalogs", catalogPayload);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to install the Pizza Club menus: " + exception.getMessage(), exception);
        }
    }

    public List<MenuItem> getAllMenuItems() {
        try {
            String string = ApiClient.get("/menu");
            return this.parseMenuList(string);
        }
        catch (Exception exception) {
            System.err.println("Warning: Failed to fetch menu items: " + exception.getMessage());
            return new ArrayList<MenuItem>();
        }
    }

    public int saveAsFlyerMenu() {
        try {
            Map<String, Object> result = SimpleJson.parseObject(ApiClient.post("/menu/flyer", ""));
            return SimpleJson.getInt(result, "savedCount", 0);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to save the menu: " + exception.getMessage(), exception);
        }
    }

    public int restoreFlyerMenu() {
        try {
            Map<String, Object> result = SimpleJson.parseObject(ApiClient.put("/menu/flyer/restore", ""));
            return SimpleJson.getInt(result, "restoredCount", 0);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to restore the saved menu: " + exception.getMessage(), exception);
        }
    }

    public int createMenuItem(String string, String string2, BigDecimal bigDecimal, String string3) {
        try {
            String string4 = string3 != null && !string3.isBlank() && !string3.equalsIgnoreCase("None") ? string3 : "";
            String string5 = String.format("{\"name\":\"%s\",\"category\":\"%s\",\"price\":%s,\"size\":\"%s\",\"active\":true,\"menuMode\":\"%s\"}", SimpleJson.escape(string), SimpleJson.escape(string2), bigDecimal != null ? bigDecimal.toPlainString() : "0", SimpleJson.escape(string4), this.getActiveMenuMode());
            String string6 = ApiClient.post("/menu", string5);
            Map<String, Object> map = SimpleJson.parseObject(string6);
            return SimpleJson.getInt(map, "menuItemId", -1);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to create menu item: " + exception.getMessage(), exception);
        }
    }

    public int createMenuItem(String string, String string2, BigDecimal bigDecimal) {
        return this.createMenuItem(string, string2, bigDecimal, null);
    }

    public void updateMenuItem(int menuItemId, String name, String category, BigDecimal price, String size) {
        try {
            String normalizedSize = size != null && !size.isBlank() && !size.equalsIgnoreCase("None") ? size : "";
            String payload = "{\"menuItemId\":" + menuItemId
                + ",\"name\":\"" + SimpleJson.escape(name) + "\""
                + ",\"category\":\"" + SimpleJson.escape(category) + "\""
                + ",\"price\":" + (price != null ? price.toPlainString() : "0")
                + ",\"size\":\"" + SimpleJson.escape(normalizedSize) + "\""
                + ",\"menuMode\":\"" + this.getActiveMenuMode() + "\"}";
            ApiClient.put("/menu", payload);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to update menu item: " + exception.getMessage(), exception);
        }
    }

    public void setActive(int n, boolean bl) {
        try {
            String string = "{\"active\":" + bl + ",\"menuMode\":\"" + this.getActiveMenuMode() + "\"}";
            ApiClient.put("/menu/" + n + "/status", string);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to update menu item status: " + exception.getMessage(), exception);
        }
    }

    public void updatePrice(int n, BigDecimal bigDecimal) {
        try {
            String string = String.format("{\"menuItemId\":%d,\"price\":%s}", n, bigDecimal != null ? bigDecimal.toPlainString() : "0");
            ApiClient.post("/menu", string);
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to update price: " + exception.getMessage(), exception);
        }
    }

    public void deleteMenuItem(int n) {
        try {
            ApiClient.delete("/menu/" + n + "?mode=" + this.getActiveMenuMode());
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to delete menu item: " + exception.getMessage(), exception);
        }
    }

    public void clearAllMenuItems() {
        try {
            ApiClient.delete("/menu");
        }
        catch (Exception exception) {
            throw new RuntimeException("Failed to clear menu items: " + exception.getMessage(), exception);
        }
    }

    private List<MenuItem> parseMenuList(String string) {
        ArrayList<MenuItem> parsedItems = new ArrayList<MenuItem>();
        List<Map<String, Object>> list = SimpleJson.parseArray(string);
        for (Map<String, Object> map : list) {
            int n = SimpleJson.getInt(map, "menuItemId", 0);
            String string2 = SimpleJson.getString(map, "name", "");
            String string3 = SimpleJson.getString(map, "category", "General");
            BigDecimal bigDecimal = SimpleJson.getBigDecimal(map, "price", BigDecimal.ZERO);
            boolean bl = SimpleJson.getBoolean(map, "active", true);
            String string4 = SimpleJson.getString(map, "size", "");
            parsedItems.add(new MenuItem(n, string2, string3, bigDecimal, bl, string4));
        }
        return this.removeDuplicateMenuItems(parsedItems);
    }

    private List<MenuItem> removeDuplicateMenuItems(List<MenuItem> items) {
        ArrayList<MenuItem> uniqueItems = new ArrayList<MenuItem>();
        HashMap<String, List<MenuItem>> pizzaGroups = new HashMap<String, List<MenuItem>>();
        Set<String> seenItems = new HashSet<String>();
        for (MenuItem item : items) {
            if (isPizzaCategory(item.getCategory())) {
                String groupKey = this.menuKey(item.getCategory(), item.getName(), "");
                pizzaGroups.computeIfAbsent(groupKey, key -> new ArrayList<MenuItem>()).add(item);
                continue;
            }
            String itemKey = this.menuKey(item.getCategory(), item.getName(), item.getSize());
            if (seenItems.add(itemKey)) {
                uniqueItems.add(item);
            }
        }
        for (List<MenuItem> pizzaItems : pizzaGroups.values()) {
            Collections.sort(pizzaItems, Comparator.comparing(MenuItem::getPrice).thenComparingInt(MenuItem::getMenuItemId));
            ArrayList<MenuItem> uniquePizzaItems = new ArrayList<MenuItem>();
            Set<String> seenPrices = new HashSet<String>();
            for (MenuItem pizzaItem : pizzaItems) {
                String priceKey = pizzaItem.getPrice().stripTrailingZeros().toPlainString();
                if (seenPrices.add(priceKey)) {
                    uniquePizzaItems.add(pizzaItem);
                }
            }
            if (uniquePizzaItems.size() > 4) {
                uniquePizzaItems.subList(4, uniquePizzaItems.size()).clear();
            }
            String[] sizes = new String[]{"Small", "Medium", "Large", "XL"};
            for (int i = 0; i < uniquePizzaItems.size(); ++i) {
                MenuItem pizzaItem = uniquePizzaItems.get(i);
                String size = pizzaItem.getSize();
                if (size == null || size.isBlank() || size.equalsIgnoreCase("None")) {
                    pizzaItem.setSize(sizes[i]);
                }
                uniqueItems.add(uniquePizzaItems.get(i));
            }
        }
        Collections.sort(uniqueItems, Comparator.comparing(MenuItem::getName, String.CASE_INSENSITIVE_ORDER)
            .thenComparing(MenuItem::getCategory, String.CASE_INSENSITIVE_ORDER)
            .thenComparingInt(item -> isPizzaCategory(item.getCategory()) ? this.pizzaSizeOrder(item.getSize()) : 0)
            .thenComparingInt(MenuItem::getMenuItemId));
        return uniqueItems;
    }

    private boolean isPizzaCategory(String category) {
        return "pizza".equalsIgnoreCase(category) || "pizza club special".equalsIgnoreCase(category);
    }

    private int pizzaSizeOrder(String size) {
        if (size == null) return Integer.MAX_VALUE;
        switch (size.trim().toLowerCase()) {
            case "small": return 0;
            case "medium": return 1;
            case "large": return 2;
            case "xl": return 3;
            default: return Integer.MAX_VALUE;
        }
    }

    private String menuKey(String category, String name, String size) {
        String normalizedSize = size == null ? "" : size.trim();
        if (normalizedSize.equalsIgnoreCase("none")) {
            normalizedSize = "";
        }
        return (category == null ? "" : category.trim().toLowerCase()) + "\u0000"
            + (name == null ? "" : name.trim().toLowerCase()) + "\u0000"
            + normalizedSize.toLowerCase();
    }
}

