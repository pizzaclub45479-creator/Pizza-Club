/*
 * Decompiled with CFR 0.152.
 */
package ui;

import dao.StockInDAO;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Component;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.Font;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.StringJoiner;
import java.util.List;
import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.JTextField;
import javax.swing.table.DefaultTableCellRenderer;
import javax.swing.table.DefaultTableModel;
import model.StockIn;
import util.BillPrinter;
import util.UIHelper;

public class BillHistoryPanel
extends JPanel {
    private final StockInDAO stockInDAO = new StockInDAO();
    private final JTextField fromField = new JTextField(LocalDate.now().withDayOfMonth(1).toString(), 10);
    private final JTextField toField = new JTextField(LocalDate.now().toString(), 10);
    private final JLabel statusLabel = new JLabel(" ");
    private DefaultTableModel tableModel;
    private JTable table;

    public BillHistoryPanel() {
        this.setLayout(new BorderLayout(12, 12));
        this.setBackground(UIHelper.PAGE_BG);
        this.setBorder(BorderFactory.createEmptyBorder(12, 12, 12, 12));
        this.add((Component)this.buildFilterBar(), "North");
        this.add((Component)this.buildTable(), "Center");
        this.add((Component)this.buildActionBar(), "South");
        this.refresh();
    }

    private JComponent buildFilterBar() {
        JPanel jPanel = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 6));
        jPanel.setBackground(UIHelper.PANEL_BG);
        jPanel.setBorder(UIHelper.createCustomTitledBorder("Filter Purchase History"));

        styleDateField(fromField);
        styleDateField(toField);
        jPanel.add(label("From"));
        jPanel.add(fromField);
        jPanel.add(label("To"));
        jPanel.add(toField);

        JButton applyButton = UIHelper.createButton("Apply Filter", UIHelper.BRAND_RED, Color.WHITE, 13);
        applyButton.addActionListener(actionEvent -> this.applyFilter());
        jPanel.add(applyButton);

        JButton showAllButton = UIHelper.createButton("Show All", new Color(60, 60, 80), Color.WHITE, 13);
        showAllButton.addActionListener(actionEvent -> this.showAll());
        jPanel.add(showAllButton);
        return jPanel;
    }

    private void styleDateField(JTextField field) {
        UIHelper.styleTextField(field);
        field.setPreferredSize(new Dimension(112, 32));
    }

    private JLabel label(String text) {
        JLabel label = new JLabel(text);
        label.setForeground(UIHelper.TEXT_PRIMARY);
        return label;
    }

    private JComponent buildTable() {
        Object[] objectArray = new String[]{"Stock-In ID", "Bill No", "Date", "Items", "Total Amount (Rs.)"};
        this.tableModel = new DefaultTableModel(objectArray, 0){

            @Override
            public boolean isCellEditable(int n, int n2) {
                return false;
            }
        };
        this.table = new JTable(this.tableModel);
        UIHelper.styleTable(this.table);

        DefaultTableCellRenderer defaultTableCellRenderer = new DefaultTableCellRenderer(){

            @Override
            public Component getTableCellRendererComponent(JTable jTable, Object object, boolean bl, boolean bl2, int n, int n2) {
                Component component = super.getTableCellRendererComponent(jTable, object, bl, bl2, n, n2);
                this.setHorizontalAlignment(4);
                this.setFont(this.getFont().deriveFont(Font.BOLD));
                if (!bl) {
                    this.setForeground(UIHelper.BRAND_AMBER);
                }
                return component;
            }
        };
        this.table.getColumnModel().getColumn(4).setCellRenderer(defaultTableCellRenderer);

        JPanel jPanel = new JPanel(new BorderLayout());
        jPanel.setBackground(UIHelper.PANEL_BG);
        jPanel.setBorder(UIHelper.createCustomTitledBorder("Purchase Bills List"));

        JScrollPane scrollPane = new JScrollPane(this.table);
        UIHelper.styleScrollPane(scrollPane);
        jPanel.add((Component)scrollPane, "Center");
        return jPanel;
    }

    private JComponent buildActionBar() {
        JPanel jPanel = new JPanel(new BorderLayout(8, 0));
        jPanel.setBackground(UIHelper.PAGE_BG);

        statusLabel.setForeground(UIHelper.TEXT_MUTED);
        jPanel.add(statusLabel, BorderLayout.CENTER);

        JPanel actions = new JPanel(new FlowLayout(FlowLayout.RIGHT, 12, 8));
        actions.setBackground(UIHelper.PAGE_BG);
        JButton jButton = UIHelper.createButton("View / Reprint Selected Bill", UIHelper.BRAND_RED, Color.WHITE, 14);
        jButton.setPreferredSize(new Dimension(270, 38));
        jButton.addActionListener(actionEvent -> this.reprintSelected());
        actions.add(jButton);
        jPanel.add(actions, BorderLayout.EAST);
        return jPanel;
    }

    public void refresh() {
        LocalDate today = LocalDate.now();
        fromField.setText(today.withDayOfMonth(1).toString());
        toField.setText(today.toString());
        loadBills(today.withDayOfMonth(1), today);
    }

    private void applyFilter() {
        try {
            LocalDate from = parseOptionalDate(fromField.getText(), "From");
            LocalDate to = parseOptionalDate(toField.getText(), "To");
            if (from != null && to != null && from.isAfter(to)) {
                throw new IllegalArgumentException("The From date must not be after the To date.");
            }
            loadBills(from, to);
        } catch (IllegalArgumentException exception) {
            showFilterError(exception.getMessage());
        }
    }

    private void showAll() {
        fromField.setText("");
        toField.setText("");
        loadBills(null, null);
    }

    private LocalDate parseOptionalDate(String value, String field) {
        String trimmed = value.trim();
        if (trimmed.isEmpty()) return null;
        try {
            return LocalDate.parse(trimmed);
        } catch (DateTimeParseException exception) {
            throw new IllegalArgumentException(field + " date must use YYYY-MM-DD format.");
        }
    }

    private void showFilterError(String message) {
        statusLabel.setForeground(UIHelper.BRAND_RED_DARK);
        statusLabel.setText("Error: " + message);
    }

    private void loadBills(LocalDate localDate, LocalDate localDate2) {
        try {
            List<StockIn> list = this.stockInDAO.getBillsBetween(localDate, localDate2);
            this.tableModel.setRowCount(0);
            for (StockIn stockIn : list) {
                StockIn detailedStockIn = this.stockInDAO.getBillWithItems(stockIn.getStockInId());
                StringJoiner items = new StringJoiner(", ");
                if (detailedStockIn != null && detailedStockIn.getItems() != null) {
                    detailedStockIn.getItems().forEach(item -> items.add(item.getItemName() + " (" + item.getQuantity().stripTrailingZeros().toPlainString() + ")"));
                }
                this.tableModel.addRow(new Object[]{stockIn.getStockInId(), stockIn.getBillNo(), stockIn.getStockDate(), items.toString(), stockIn.getTotalAmount()});
            }
            statusLabel.setForeground(UIHelper.TEXT_MUTED);
            statusLabel.setText(list.size() + " purchase bill(s)");
        } catch (RuntimeException exception) {
            statusLabel.setForeground(UIHelper.BRAND_RED_DARK);
            statusLabel.setText("Error: " + exception.getMessage());
        }
    }

    private void reprintSelected() {
        int n = this.table.getSelectedRow();
        if (n < 0) {
            JOptionPane.showMessageDialog(this, "Select a bill first.", "No Selection", 2);
            return;
        }
        int n2 = (Integer)this.tableModel.getValueAt(n, 0);
        StockIn stockIn = this.stockInDAO.getBillWithItems(n2);
        BillPrinter.showStockInBill(this, stockIn);
    }
}

