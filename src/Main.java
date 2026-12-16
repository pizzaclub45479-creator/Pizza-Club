/*
 * Decompiled with CFR 0.152.
 */
import java.awt.Color;
import java.awt.Font;
import java.util.Enumeration;
import javax.swing.SwingUtilities;
import javax.swing.UIManager;
import javax.swing.plaf.FontUIResource;
import ui.MainFrame;
import util.SeedPizzaClubMenu;
import util.UIHelper;
import dao.MenuDAO;
import api.ApiClient;
import api.OfflineStore;
import api.OfflineSyncService;

public class Main {
    public static void main(String[] stringArray) {
        if (ApiClient.isOfflineMode()) {
            try {
                if (!OfflineStore.isReady()) {
                    System.out.println("Offline menus are empty. Loading Pizza Club menus...");
                    SeedPizzaClubMenu.installMenus();
                }
            } catch (Exception e) {
                System.err.println("Offline menu initialization failed: " + e.getMessage());
            }
        } else new Thread(() -> {
            try {
                MenuDAO dao = new MenuDAO();
                if (dao.getMenuItemsForMode("regular").isEmpty()
                        && dao.getMenuItemsForMode("offers").isEmpty()) {
                    System.out.println("Menus are empty. Loading Pizza Club menus...");
                    SeedPizzaClubMenu.installMenus();
                }
                if (!OfflineStore.isReady()) OfflineSyncService.prepareOfflineData();
            } catch (Exception e) {
                System.err.println("Offline cache refresh skipped: " + e.getMessage());
            }
        }).start();

        SwingUtilities.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
                // Global polish: Segoe UI everywhere + softer widget defaults
                FontUIResource uiFont = new FontUIResource(new Font("Segoe UI", Font.PLAIN, 14));
                Enumeration<Object> keys = UIManager.getDefaults().keys();
                while (keys.hasMoreElements()) {
                    Object key = keys.nextElement();
                    if (UIManager.get(key) instanceof FontUIResource) {
                        UIManager.put(key, uiFont);
                    }
                }
                UIManager.put("OptionPane.messageFont", new Font("Segoe UI", Font.PLAIN, 13));
                UIManager.put("OptionPane.buttonFont", new Font("Segoe UI", Font.BOLD, 12));
                UIManager.put("Panel.background", UIHelper.PAGE_BG);
                UIManager.put("Panel.foreground", UIHelper.TEXT_PRIMARY);
                UIManager.put("Label.foreground", UIHelper.TEXT_PRIMARY);
                UIManager.put("TextField.background", UIHelper.CARD_BG);
                UIManager.put("TextField.foreground", UIHelper.TEXT_PRIMARY);
                UIManager.put("TextField.disabledForeground", UIHelper.TEXT_MUTED);
                UIManager.put("ComboBox.background", UIHelper.CARD_BG);
                UIManager.put("ComboBox.foreground", UIHelper.TEXT_PRIMARY);
                UIManager.put("ComboBox.disabledBackground", UIHelper.PANEL_BG);
                UIManager.put("ComboBox.disabledForeground", UIHelper.TEXT_MUTED);
                UIManager.put("List.background", UIHelper.CARD_BG);
                UIManager.put("List.foreground", UIHelper.TEXT_PRIMARY);
                UIManager.put("List.selectionBackground", UIHelper.BRAND_RED);
                UIManager.put("List.selectionForeground", Color.WHITE);
                UIManager.put("TabbedPane.selected", UIHelper.PANEL_BG);
                UIManager.put("TabbedPane.contentAreaColor", UIHelper.PANEL_BG);
            }
            catch (Exception exception) {
                // empty catch block
            }
            new MainFrame().setVisible(true);
        });
    }
}
