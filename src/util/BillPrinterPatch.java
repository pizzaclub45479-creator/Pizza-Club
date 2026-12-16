/*
 * Decompiled with CFR 0.152.
 */
package util;

import java.awt.Component;
import java.awt.Dialog;
import java.awt.Dimension;
import java.awt.Window;
import java.awt.print.PrinterException;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import javax.print.attribute.HashPrintRequestAttributeSet;
import javax.print.attribute.standard.MediaPrintableArea;
import javax.print.attribute.standard.OrientationRequested;
import javax.swing.JDialog;
import javax.swing.JEditorPane;
import javax.swing.JOptionPane;
import javax.swing.JScrollPane;
import javax.swing.JTextArea;
import java.awt.BorderLayout;
import model.Order;
import model.StockIn;

final class BillPrinterPatch {
    private BillPrinterPatch() {
    }

    public static void showOrderBill(Component component, Order order) {
        BillPrinterPatch.printHtml(component, BillPrinterPatch.formatOrderHtml(order));
    }

    public static void previewOrderBill(Component component, Order order) {
        if (order == null) {
            JOptionPane.showMessageDialog(component, "Could not load the selected order.", "Order Error", JOptionPane.ERROR_MESSAGE);
            return;
        }

        JEditorPane bill = new JEditorPane("text/html", BillPrinterPatch.formatOrderHtml(order));
        bill.setEditable(false);
        bill.setBackground(java.awt.Color.WHITE);
        bill.setCaretPosition(0);
        bill.setPreferredSize(new Dimension(360, 520));

        JDialog dialog = new JDialog(
            (Window) javax.swing.SwingUtilities.getWindowAncestor(component),
            "Order Bill - " + BillPrinterPatch.escapeHtml(order.getOrderNo()),
            Dialog.ModalityType.DOCUMENT_MODAL
        );
        dialog.setDefaultCloseOperation(JDialog.DISPOSE_ON_CLOSE);
        dialog.add(new JScrollPane(bill), BorderLayout.CENTER);
        dialog.setSize(400, 580);
        dialog.setLocationRelativeTo(component);
        dialog.setVisible(true);
    }

    public static void showStockInBill(Component component, StockIn stockIn) {
        BillPrinterPatch.printHtml(component, BillPrinterPatch.formatStockHtml(stockIn));
    }

    public static void showReportText(Component component, String string, String string2) {
        JEditorPane jEditorPane = new JEditorPane("text/plain", string2);
        jEditorPane.setEditable(false);
        jEditorPane.setCaretPosition(0);
        jEditorPane.setFont(new java.awt.Font("Monospaced", java.awt.Font.PLAIN, 12));
        try {
            HashPrintRequestAttributeSet hashPrintRequestAttributeSet = new HashPrintRequestAttributeSet();
            hashPrintRequestAttributeSet.add(new MediaPrintableArea(1, 1, 78, 270, 1000));
            hashPrintRequestAttributeSet.add(OrientationRequested.PORTRAIT);
            jEditorPane.print(null, null, false, null, hashPrintRequestAttributeSet, false);
        }
        catch (PrinterException printerException) {
            JOptionPane.showMessageDialog(component, "Print error: " + printerException.getMessage(), "Print Error", 0);
        }
    }

    private static void printHtml(Component component, String string) {
        JEditorPane jEditorPane = new JEditorPane("text/html", string);
        jEditorPane.setEditable(false);
        jEditorPane.setCaretPosition(0);
        try {
            HashPrintRequestAttributeSet hashPrintRequestAttributeSet = new HashPrintRequestAttributeSet();
            hashPrintRequestAttributeSet.add(new MediaPrintableArea(1, 1, 78, 270, 1000));
            hashPrintRequestAttributeSet.add(OrientationRequested.PORTRAIT);
            jEditorPane.print(null, null, false, null, hashPrintRequestAttributeSet, false);
        }
        catch (PrinterException printerException) {
            JOptionPane.showMessageDialog(component, "Print error: " + printerException.getMessage(), "Print Error", 0);
        }
    }

    private static String formatOrderHtml(Order order) {
        StringBuilder stringBuilder = new StringBuilder("<html><body style='font-family:Arial;font-size:10pt;width:100%;'>");
        stringBuilder.append("<div style='text-align:center;font-size:16pt;font-weight:bold;color:#e01f2b;'>PIZZA CLUB</div>");
        stringBuilder.append("<div style='text-align:center;font-size:11pt;font-weight:bold;'>SALES RECEIPT</div><hr>");
        stringBuilder.append("<b>Order #:</b> ").append(BillPrinterPatch.escapeHtml(order.getOrderNo())).append("<br>");
        stringBuilder.append("<b>Date:</b> ").append(BillPrinterPatch.escapeHtml(String.valueOf(order.getOrderDate()))).append("<br>");
        stringBuilder.append("<b>Time:</b> ").append(order.getOrderTime() == null ? "" : order.getOrderTime().format(DateTimeFormatter.ofPattern("hh:mm a"))).append("<br>");
        stringBuilder.append("<b>Type:</b> ").append(BillPrinterPatch.escapeHtml(order.getOrderType())).append("<br>");
        if (order.getTableNumber() != null && !order.getTableNumber().trim().isEmpty()) {
            stringBuilder.append("<b>Table No.:</b> ").append(BillPrinterPatch.escapeHtml(order.getTableNumber())).append("<br>");
        }
        stringBuilder.append("<b>Payment:</b> ").append(BillPrinterPatch.escapeHtml(order.getPaymentType())).append("<hr>");
        stringBuilder.append("<table width='100%'><tr><th align='left'>Item</th><th>Qty</th><th align='right'>Total</th></tr>");
        if (order.getItems() != null) {
            order.getItems().forEach(orderItem -> stringBuilder.append("<tr><td>").append(BillPrinterPatch.escapeHtml(orderItem.getMenuItemName())).append("</td><td align='center'>").append(orderItem.getQuantity()).append("</td><td align='right'>Rs.").append(BillPrinterPatch.money(orderItem.getLineTotal())).append("</td></tr>"));
        }
        stringBuilder.append("</table><hr><table width='100%'>");
        stringBuilder.append("<tr><td>Subtotal:</td><td align='right'>Rs.").append(BillPrinterPatch.money(order.getSubtotal())).append("</td></tr>");
        if (BillPrinterPatch.positive(order.getDiscount())) {
            stringBuilder.append("<tr><td>Discount:</td><td align='right'>- Rs.").append(BillPrinterPatch.money(order.getDiscount())).append("</td></tr>");
        }
        if (BillPrinterPatch.positive(order.getDeliveryCharge())) {
            stringBuilder.append("<tr><td>Delivery Charges:</td><td align='right'>Rs.").append(BillPrinterPatch.money(order.getDeliveryCharge())).append("</td></tr>");
        }
        if (BillPrinterPatch.positive(order.getServiceCharge())) {
            stringBuilder.append("<tr><td>Service Charges (").append(BillPrinterPatch.money(order.getServiceChargePercent())).append("%):</td><td align='right'>Rs.").append(BillPrinterPatch.money(order.getServiceCharge())).append("</td></tr>");
        }
        stringBuilder.append("<tr style='font-size:11pt;font-weight:bold;'><td>TOTAL:</td><td align='right'>Rs.").append(BillPrinterPatch.money(order.getTotalAmount())).append("</td></tr></table><hr>");
        stringBuilder.append("<div style='text-align:center;'>Thank you for visiting Pizza Club!<br>");
        stringBuilder.append("<b>ADDRESS:</b> MAIN G.T. ROAD, NEAR KHUSHAL KHAN KHATTAK LIBRARY,<br>");
        stringBuilder.append("ALI GRAH U-TURN, AKORA KHATTAK<br>");
        stringBuilder.append("<b>CONTACT NUMBER: 0331-3005858 | 0311-9192439</b></div></body></html>");
        return stringBuilder.toString();
    }

    private static String formatStockHtml(StockIn stockIn) {
        StringBuilder stringBuilder = new StringBuilder("<html><body style='font-family:Arial;font-size:10pt;width:100%;'>");
        stringBuilder.append("<div style='text-align:center;font-size:16pt;font-weight:bold;color:#e01f2b;'>PIZZA CLUB</div>");
        stringBuilder.append("<div style='text-align:center;font-size:8pt;'>MAIN G.T. ROAD, NEAR KHUSHAL KHAN KHATTAK LIBRARY,<br>ALI GRAH U-TURN, AKORA KHATTAK<br>0331-3005858 | 0311-9192439</div>");
        stringBuilder.append("<div style='text-align:center;font-size:11pt;font-weight:bold;'>STOCK PURCHASE RECEIPT</div><hr>");
        stringBuilder.append("<b>Bill No:</b> ").append(stockIn.getBillNo()).append("<br>");
        stringBuilder.append("<b>Date:</b> ").append(stockIn.getStockDate()).append("<hr>");
        stringBuilder.append("<table width='100%' style='table-layout:fixed;'><tr><th align='left' width='42%'>Item</th><th width='12%'>Qty</th><th align='right' width='22%'>Unit Cost</th><th align='right' width='24%'>Amount</th></tr>");
        if (stockIn.getItems() != null) {
            stockIn.getItems().forEach(stockInItem -> stringBuilder.append("<tr><td style='font-weight:bold;word-wrap:break-word;'>").append(BillPrinterPatch.escapeHtml(stockInItem.getItemName())).append("</td><td align='center'>").append(stockInItem.getQuantity()).append("</td><td align='right'>Rs.").append(BillPrinterPatch.money(stockInItem.getUnitPrice())).append("</td><td align='right'>Rs.").append(BillPrinterPatch.money(stockInItem.getLineTotal())).append("</td></tr>"));
        }
        stringBuilder.append("</table><hr><table width='100%'><tr style='font-size:11pt;font-weight:bold;'><td>TOTAL:</td><td align='right'>Rs.").append(BillPrinterPatch.money(stockIn.getTotalAmount())).append("</td></tr></table>");
        if (stockIn.getRemarks() != null && !stockIn.getRemarks().trim().isEmpty()) {
            stringBuilder.append("<br><b>Remarks:</b> ").append(stockIn.getRemarks());
        }
        return stringBuilder.append("</body></html>").toString();
    }

    private static boolean positive(BigDecimal bigDecimal) {
        return bigDecimal != null && bigDecimal.signum() > 0;
    }

    private static String money(BigDecimal bigDecimal) {
        return bigDecimal == null ? "0" : bigDecimal.toPlainString();
    }

    private static String escapeHtml(String string) {
        if (string == null) {
            return "";
        }
        return string.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;");
    }
}
