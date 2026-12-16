import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: true })
});

const API_URL = Constants.expoConfig?.extra?.apiUrl || 'https://bkr-fastfood-backend-6snv.onrender.com/api';
const POLL_MS = 30000;

const GOLD = '#f4bd43';
const GOLD_BRIGHT = '#805000';
const RED = '#b42318';
const RED_DARK = '#7f1d1d';
const PAGE_BG = '#f3f5f7';
const CARD = '#ffffff';
const TEXT_PRIMARY = '#1f2937';

const formatMoney = (value) => `Rs ${Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const formatUnitPrice = (value) => `Rs ${Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 4 })}`;
const localToday = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const today = localToday;
const monthStart = () => `${today().slice(0, 7)}-01`;

function summarizeOrders(orders) {
  return orders.reduce((totals, order) => {
    const amount = Number(order.totalAmount) || 0;
    const paymentType = String(order.paymentType || 'Cash').toLowerCase();
    if (paymentType === 'online') totals.onlineSales += amount;
    else if (paymentType === 'card') totals.cardSales += amount;
    else totals.cashSales += amount;
    totals.deliveryCharges += Number(order.deliveryCharge) || 0;
    totals.serviceCharges += Number(order.serviceCharge) || 0;
    return totals;
  }, { cashSales: 0, onlineSales: 0, cardSales: 0, deliveryCharges: 0, serviceCharges: 0 });
}

function validatePurchaseDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try { message = (await response.json()).error || message; } catch (_error) {}
    throw new Error(message);
  }
  return response.json();
}

async function postJson(path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try { message = (await response.json()).error || message; } catch (_error) {}
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

async function deleteJson(path) {
  const response = await fetch(`${API_URL}${path}`, { method: 'DELETE' });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try { message = (await response.json()).error || message; } catch (_error) {}
    throw new Error(message);
  }
}

async function notifyNewOrders(orders) {
  if (!orders.length) return;
  const previous = await AsyncStorage.getItem('lastOrderId');
  const newest = String(Math.max(...orders.map((order) => Number(order.orderId || 0))));
  if (previous && Number(newest) > Number(previous)) {
    const count = orders.filter((order) => Number(order.orderId) > Number(previous)).length;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'New Pizza Club order', body: `${count} new order${count === 1 ? '' : 's'} received.` },
      trigger: null
    });
  }
  if (!previous || Number(newest) > Number(previous)) await AsyncStorage.setItem('lastOrderId', newest);
}

/** Small Pizza Club badge for the monitor header. */
function PizzaClubLogoBadge({ size = 64 }) {
  const ring = size;
  const dome = size - Math.max(4, Math.round(size * 0.09));
  return (
    <View style={[styles.logoRing, { width: ring, height: ring, borderRadius: ring / 2 }]}>
      <View style={[styles.logoDome, { width: dome, height: dome, borderRadius: dome / 2 }]}>
        <Text style={[styles.logoWordmark, { fontSize: size * 0.25 }]}>PIZZA</Text>
        <View style={styles.logoBanner}>
          <Text style={styles.logoBannerText}>CLUB</Text>
        </View>
      </View>
    </View>
  );
}

function OrderDetailModal({ visible, onClose, loading, error, order }) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{order ? (order.orderNo || `Order #${order.orderId}`) : 'Order Details'}</Text>
            <Pressable onPress={onClose} hitSlop={10}><Text style={styles.modalClose}>Close</Text></Pressable>
          </View>
          {loading ? (
            <ActivityIndicator size="large" color={RED} style={{ marginVertical: 30 }} />
          ) : error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : order ? (
            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.modalMeta}>{order.customerName || 'Walk-in'}  ·  {order.orderType || 'Dine In'}  ·  {order.paymentType || 'Cash'}</Text>
              <Text style={styles.modalMeta}>{order.orderDate || ''} {order.orderTime || ''}</Text>
              <View style={styles.modalDivider} />
              {(order.items || []).map((line, index) => (
                <View key={index} style={styles.lineRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lineName}>{line.menuItemName}</Text>
                    <Text style={styles.lineQty}>Qty {line.quantity} × {formatMoney(line.unitPrice)}</Text>
                  </View>
                  <Text style={styles.lineTotal}>{formatMoney(line.lineTotal)}</Text>
                </View>
              ))}
              <View style={styles.modalDivider} />
              <View style={styles.totalsRow}><Text style={styles.totalsLabel}>Subtotal</Text><Text style={styles.totalsValue}>{formatMoney(order.subtotal)}</Text></View>
              {Number(order.discount) > 0 ? <View style={styles.totalsRow}><Text style={styles.totalsLabel}>Discount</Text><Text style={styles.totalsValue}>-{formatMoney(order.discount)}</Text></View> : null}
              {Number(order.deliveryCharge) > 0 ? <View style={styles.totalsRow}><Text style={styles.totalsLabel}>Delivery</Text><Text style={styles.totalsValue}>{formatMoney(order.deliveryCharge)}</Text></View> : null}
              {Number(order.serviceCharge) > 0 ? <View style={styles.totalsRow}><Text style={styles.totalsLabel}>Service ({order.serviceChargePercent}%)</Text><Text style={styles.totalsValue}>{formatMoney(order.serviceCharge)}</Text></View> : null}
              <View style={styles.totalsRow}><Text style={styles.grandLabel}>Total</Text><Text style={styles.grandValue}>{formatMoney(order.totalAmount)}</Text></View>
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function InventoryTab({ inventory, loading, error, onRefresh }) {
  return (
    <ScrollView contentContainerStyle={styles.tabContent} refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} tintColor={RED} />}>
      <Text style={styles.pageTitle}>Current inventory</Text>
      <Text style={styles.pageHint}>Live stock quantities from the restaurant system</Text>
      {error ? <Pressable onPress={onRefresh} style={styles.error}><Text style={styles.errorTitle}>Connection issue</Text><Text style={styles.errorText}>{error}. Tap to retry.</Text></Pressable> : null}
      {inventory.map((item) => {
        const low = Number(item.quantity) <= Number(item.reorderLevel);
        return (
          <View key={String(item.itemId)} style={[styles.inventoryRow, low && styles.inventoryRowLow]}>
            <View style={styles.inventoryInfo}>
              <Text style={styles.inventoryName}>{item.itemName}</Text>
              <Text style={styles.inventoryMeta}>Reorder at {item.reorderLevel || 0}</Text>
            </View>
            <Text style={[styles.inventoryQuantity, low && styles.inventoryQuantityLow]}>{Number(item.quantity || 0).toLocaleString()}</Text>
          </View>
        );
      })}
      {!loading && !inventory.length ? <View style={styles.empty}><Text style={styles.emptyTitle}>No inventory items</Text><Text style={styles.emptyText}>Inventory added on the desktop app will appear here.</Text></View> : null}
    </ScrollView>
  );
}

function SalesTab({ sales, loading, error, from, to, setFrom, setTo, onLoad }) {
  return (
    <ScrollView contentContainerStyle={styles.tabContent} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => onLoad(from, to)} tintColor={RED} />}>
      <Text style={styles.pageTitle}>Sales report</Text>
      <Text style={styles.pageHint}>Review sales for any date range</Text>
      <View style={styles.dateFilters}>
        <View style={styles.dateField}><Text style={styles.fieldLabel}>From</Text><TextInput value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" placeholderTextColor="#667085" style={styles.dateInput} /></View>
        <View style={styles.dateField}><Text style={styles.fieldLabel}>To</Text><TextInput value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" placeholderTextColor="#667085" style={styles.dateInput} /></View>
        <Pressable disabled={loading} onPress={() => onLoad(from, to)} style={[styles.filterButton, loading && styles.disabledButton]}><Text style={styles.filterButtonText}>{loading ? 'Loading…' : 'Filter'}</Text></Pressable>
      </View>
      {error ? <Pressable onPress={() => onLoad(from, to)} style={styles.error}><Text style={styles.errorTitle}>Connection issue</Text><Text style={styles.errorText}>{error}. Tap to retry.</Text></Pressable> : null}
      <View style={styles.reportMetrics}>
        <View style={[styles.reportMetric, styles.salesMetric]}><Text style={[styles.metricLabel, styles.metricLabelLight]}>TOTAL SALES</Text><Text style={styles.salesValue}>{formatMoney(sales.totalSales)}</Text></View>
        <View style={[styles.reportMetric, styles.ordersMetric]}><Text style={styles.metricLabel}>ORDERS</Text><Text style={styles.ordersValue}>{sales.orderCount}</Text></View>
      </View>
      <View style={styles.reportBreakdowns}>
        <View style={styles.reportBreakdownRow}>
          <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>CASH SALES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(sales.cashSales)}</Text></View>
          <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>ONLINE SALES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(sales.onlineSales)}</Text></View>
        </View>
        <View style={styles.reportBreakdownRow}>
          <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>CARD SALES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(sales.cardSales)}</Text></View>
          <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>DELIVERY CHARGES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(sales.deliveryCharges)}</Text></View>
        </View>
        <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>SERVICE CHARGES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(sales.serviceCharges)}</Text></View>
      </View>
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Item sales</Text><Text style={styles.sectionCount}>{from} to {to}</Text></View>
      {sales.items.map((item) => (
        <View key={item.itemName} style={styles.salesRow}><View style={styles.inventoryInfo}><Text style={styles.inventoryName}>{item.itemName}</Text><Text style={styles.inventoryMeta}>Quantity sold: {item.quantity}</Text></View><Text style={styles.orderTotal}>{formatMoney(item.totalSales)}</Text></View>
      ))}
      {!loading && !sales.items.length ? <View style={styles.empty}><Text style={styles.emptyTitle}>No sales for this period</Text><Text style={styles.emptyText}>Try another date range.</Text></View> : null}
    </ScrollView>
  );
}

const PURCHASE_UNITS = ['packet', 'kg', 'g', 'L', 'mL', 'piece', 'box'];

function ItemPurchasesTab({ from, to, setFrom, setTo }) {
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [records, setRecords] = useState([]);
  const [totalPaid, setTotalPaid] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [appliedRange, setAppliedRange] = useState({ from: monthStart(), to: localToday() });
  const [addItemVisible, setAddItemVisible] = useState(false);
  const [addPurchaseVisible, setAddPurchaseVisible] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(localToday());
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('packet');
  const [purchaseCost, setPurchaseCost] = useState('');

  const loadRecords = async (itemId = selectedItem?.itemId, start = from, end = to) => {
    if (!itemId) {
      setRecords([]);
      setTotalPaid(0);
      setAppliedRange({ from: start || '', to: end || '' });
      return;
    }
    if ((start && !validatePurchaseDate(start)) || (end && !validatePurchaseDate(end))) throw new Error('Dates must use YYYY-MM-DD format.');
    if (start && end && start > end) throw new Error('The From date must not be after the To date.');
    const params = [];
    if (start) params.push(`from=${encodeURIComponent(start)}`);
    if (end) params.push(`to=${encodeURIComponent(end)}`);
    const query = params.length ? `?${params.join('&')}` : '';
    const result = await getJson(`/purchase-history/items/${itemId}/records${query}`);
    setRecords(result.records || []);
    setTotalPaid(Number(result.totalPaid || 0));
    setAppliedRange({ from: start || '', to: end || '' });
  };

  const loadItems = async () => {
    setLoading(true);
    try {
      const loadedItems = await getJson('/purchase-history/items');
      setItems(loadedItems);
      const nextItem = loadedItems.find((item) => item.itemId === selectedItem?.itemId) || loadedItems[0] || null;
      setSelectedItem(nextItem);
      await loadRecords(nextItem?.itemId);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load item purchase history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadItems(); }, []);

  const selectItem = async (item) => {
    setSelectedItem(item);
    setLoading(true);
    try {
      await loadRecords(item.itemId);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load purchase history');
    } finally {
      setLoading(false);
    }
  };

  const saveItem = async () => {
    const itemName = newItemName.trim();
    if (!itemName) {
      setError('Enter an item name.');
      return;
    }
    setSaving(true);
    try {
      const item = await postJson('/purchase-history/items', { itemName });
      setItems((current) => [...current, item].sort((a, b) => a.itemName.localeCompare(b.itemName)));
      setSelectedItem(item);
      setNewItemName('');
      setAddItemVisible(false);
      setError('');
      try {
        await loadRecords(item.itemId);
      } catch (requestError) {
        setError(`Item added, but its history could not be loaded: ${requestError.message || 'Please refresh.'}`);
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to add item');
    } finally {
      setSaving(false);
    }
  };

  const deleteSelectedItem = async () => {
    if (!selectedItem) return;
    const itemToDelete = selectedItem;
    setSaving(true);
    try {
      await deleteJson(`/purchase-history/items/${itemToDelete.itemId}`);
      const remainingItems = items.filter((item) => item.itemId !== itemToDelete.itemId);
      const nextItem = remainingItems[0] || null;
      setItems(remainingItems);
      setSelectedItem(nextItem);
      setRecords([]);
      setTotalPaid(0);
      setError('');
      try {
        await loadRecords(nextItem?.itemId);
      } catch (requestError) {
        setError(`Item deleted, but the next history could not be loaded: ${requestError.message || 'Please refresh.'}`);
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete item');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteItem = () => {
    if (!selectedItem || saving) return;
    Alert.alert(
      'Delete item?',
      `Delete "${selectedItem.itemName}" and all of its purchase history? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: deleteSelectedItem }
      ]
    );
  };

  const savePurchase = async () => {
    if (!selectedItem) {
      setError('Add or select an item first.');
      return;
    }
    const parsedQuantity = Number(quantity);
    const parsedCost = Number(purchaseCost);
    if (!validatePurchaseDate(purchaseDate) || !Number.isFinite(parsedQuantity) || parsedQuantity <= 0 ||
      Math.abs(parsedQuantity * 1000 - Math.round(parsedQuantity * 1000)) > 1e-7 ||
      !Number.isFinite(parsedCost) || parsedCost < 0 ||
      Math.abs(parsedCost * 100 - Math.round(parsedCost * 100)) > 1e-6) {
      setError('Enter a valid date, quantity (up to 3 decimals), and price (up to 2 decimals).');
      return;
    }
    setSaving(true);
    try {
      await postJson(`/purchase-history/items/${selectedItem.itemId}/records`, {
        date: purchaseDate,
        quantity: parsedQuantity,
        unit,
        totalPaid: parsedCost
      });
      setQuantity('');
      setPurchaseCost('');
      setPurchaseDate(localToday());
      setAddPurchaseVisible(false);
      setError('');
      try {
        await loadRecords(selectedItem.itemId);
      } catch (requestError) {
        setError(`Purchase saved, but history could not be refreshed: ${requestError.message || 'Please refresh.'}`);
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to save purchase');
    } finally {
      setSaving(false);
    }
  };

  const unitPrice = Number(quantity) > 0 && Number(purchaseCost) >= 0
    ? Number(purchaseCost) / Number(quantity)
    : null;

  return (
    <ScrollView
      contentContainerStyle={styles.purchaseContent}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadItems} tintColor={RED} />}
    >
      <Text style={styles.pageTitle}>Item purchase history</Text>
      <Text style={styles.pageHint}>Record full purchase prices and track cost per unit.</Text>
      {error ? <Pressable onPress={loadItems} style={styles.error}><Text style={styles.errorTitle}>Purchase history issue</Text><Text style={styles.errorText}>{error}. Tap to retry.</Text></Pressable> : null}

      <Text style={styles.purchaseSectionLabel}>PURCHASE ITEMS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.purchaseItemList}>
        <Pressable onPress={() => { setError(''); setAddItemVisible(true); }} style={[styles.purchaseItemButton, styles.purchaseItemAdd]}>
          <Text style={styles.purchaseItemAddText}>＋ Add item</Text>
        </Pressable>
        {items.map((item) => (
          <Pressable
            key={String(item.itemId)}
            onPress={() => selectItem(item)}
            style={[styles.purchaseItemButton, selectedItem?.itemId === item.itemId && styles.purchaseItemSelected]}
          >
            <Text style={styles.purchaseItemName}>{item.itemName}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.purchaseHistoryHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{selectedItem?.itemName || 'Purchase history'}</Text>
          <Text style={styles.sectionCount}>{records.length} record{records.length === 1 ? '' : 's'}</Text>
        </View>
        <Pressable disabled={!selectedItem} onPress={() => { setError(''); setPurchaseDate(localToday()); setAddPurchaseVisible(true); }} style={[styles.purchaseAddButton, !selectedItem && styles.disabledButton]}>
          <Text style={styles.purchaseAddButtonText}>＋ Add Purchase</Text>
        </Pressable>
      </View>

      <View style={styles.purchaseFilterCard}>
        <Text style={styles.fieldLabel}>FILTER PURCHASE HISTORY BY DATE</Text>
        <TextInput value={from} onChangeText={setFrom} placeholder="From · YYYY-MM-DD" placeholderTextColor="#667085" style={styles.dateInput} />
        <TextInput value={to} onChangeText={setTo} placeholder="To · YYYY-MM-DD" placeholderTextColor="#667085" style={styles.dateInput} />
        <View style={styles.purchaseFilterActions}>
          <Pressable onPress={() => loadRecords().catch((requestError) => setError(requestError.message || 'Unable to filter history'))} style={styles.filterButton}>
            <Text style={styles.filterButtonText}>Apply Filter</Text>
          </Pressable>
          <Pressable onPress={() => { setFrom(''); setTo(''); loadRecords(selectedItem?.itemId, '', '').catch((requestError) => setError(requestError.message || 'Unable to load history')); }} style={styles.clearFilterButton}>
            <Text style={styles.filterButtonText}>Show All</Text>
          </Pressable>
          <Pressable disabled={!selectedItem || saving} onPress={confirmDeleteItem} style={[styles.deleteItemButton, (!selectedItem || saving) && styles.disabledButton]}>
            <Text style={styles.filterButtonText}>Delete Item</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.purchaseTotalCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.purchaseTotalLabel}>TOTAL PURCHASED · {appliedRange.from || appliedRange.to ? 'FILTERED' : 'ALL TIME'}</Text>
          <Text style={styles.purchaseTotalHint}>{appliedRange.from || appliedRange.to ? 'For the selected date range' : `All recorded purchases for ${selectedItem?.itemName || 'this item'}`}</Text>
        </View>
        <Text style={styles.purchaseTotalValue}>{formatMoney(totalPaid)}</Text>
      </View>

      {loading ? <ActivityIndicator size="small" color={RED} style={{ margin: 20 }} /> : records.length ? records.map((record) => (
        <View key={String(record.purchaseId)} style={styles.purchaseRecord}>
          <View style={styles.purchaseRecordMain}>
            <Text style={styles.purchaseRecordDate}>{record.date}</Text>
            <Text style={styles.purchaseRecordQty}>{Number(record.quantity).toLocaleString()} {record.unit}</Text>
            <Text style={styles.purchaseRecordUnitPrice}>{formatMoney(record.unitPrice)} / {record.unit}</Text>
          </View>
          <Text style={styles.purchaseRecordPaid}>{formatMoney(record.totalPaid)}</Text>
        </View>
      )) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{selectedItem ? 'No purchases in this range' : 'No purchase items yet'}</Text>
          <Text style={styles.emptyText}>{selectedItem ? 'Add a purchase to start building this item’s history.' : 'Tap “Add item” to create your first item.'}</Text>
        </View>
      )}

      <Modal visible={addItemVisible} animationType="slide" transparent onRequestClose={() => setAddItemVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add purchase item</Text>
            {error ? <Text style={styles.modalErrorText}>{error}</Text> : null}
            <TextInput value={newItemName} onChangeText={setNewItemName} placeholder="Item name" placeholderTextColor="#667085" style={styles.dateInput} maxLength={100} />
            <View style={styles.purchaseFilterActions}>
              <Pressable disabled={saving} onPress={() => setAddItemVisible(false)} style={styles.clearFilterButton}><Text style={styles.filterButtonText}>Cancel</Text></Pressable>
              <Pressable disabled={saving} onPress={saveItem} style={styles.filterButton}><Text style={styles.filterButtonText}>{saving ? 'Saving…' : 'Add Item'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={addPurchaseVisible}
        animationType="slide"
        transparent
        onShow={() => setPurchaseDate(localToday())}
        onRequestClose={() => setAddPurchaseVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.purchaseModalScroll}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Add purchase · {selectedItem?.itemName}</Text>
              {error ? <Text style={styles.modalErrorText}>{error}</Text> : null}
              <Text style={styles.fieldLabel}>PURCHASE DATE</Text>
              <TextInput value={purchaseDate} onChangeText={setPurchaseDate} placeholder="YYYY-MM-DD" placeholderTextColor="#667085" style={styles.dateInput} />
              <Text style={styles.fieldLabel}>UNIT</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.unitPicker}>
                {PURCHASE_UNITS.map((option) => (
                  <Pressable key={option} onPress={() => setUnit(option)} style={[styles.unitButton, unit === option && styles.unitButtonSelected]}>
                    <Text style={[styles.unitButtonText, unit === option && styles.unitButtonTextSelected]}>{option}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={styles.fieldLabel}>QUANTITY</Text>
              <TextInput value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder="e.g. 2.5" placeholderTextColor="#667085" style={styles.dateInput} />
              <Text style={styles.fieldLabel}>FULL PURCHASE PRICE (RS)</Text>
              <TextInput value={purchaseCost} onChangeText={setPurchaseCost} keyboardType="decimal-pad" placeholder="Total amount paid" placeholderTextColor="#667085" style={styles.dateInput} />
              <Text style={styles.unitPricePreview}>
                {unitPrice == null || !Number.isFinite(unitPrice) ? 'Price per unit will calculate automatically' : `${formatUnitPrice(unitPrice)} / ${unit}`}
              </Text>
              <View style={styles.purchaseFilterActions}>
                <Pressable disabled={saving} onPress={() => setAddPurchaseVisible(false)} style={styles.clearFilterButton}><Text style={styles.filterButtonText}>Cancel</Text></Pressable>
                <Pressable disabled={saving} onPress={savePurchase} style={styles.filterButton}><Text style={styles.filterButtonText}>{saving ? 'Saving…' : 'Save Purchase'}</Text></Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const EMPTY_CLOSING_REPORT = (date) => ({
  date,
  openingCash: '0',
  cashSales: '0',
  onlineSales: '0',
  sales: '0',
  expensesTotal: '0',
  endingCash: '0',
  expenses: []
});

function ClosingReportsTab() {
  const [view, setView] = useState('daily');
  const [date, setDate] = useState(localToday());
  const [appliedDate, setAppliedDate] = useState(localToday());
  const [month, setMonth] = useState(localToday().slice(0, 7));
  const [report, setReport] = useState(() => EMPTY_CLOSING_REPORT(localToday()));
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDailyReport = async (reportDate) => {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const saved = await getJson(`/closing-reports?from=${encodeURIComponent(reportDate)}&to=${encodeURIComponent(reportDate)}`);
      const loaded = saved[0];
      if (loaded) {
        setReport({
          date: loaded.date,
          openingCash: String(loaded.openingCash || 0),
          cashSales: String(loaded.cashSales || 0),
          onlineSales: String(loaded.onlineSales || 0),
          sales: String(loaded.sales || 0),
          expensesTotal: String(loaded.expensesTotal || 0),
          endingCash: String(loaded.endingCash || 0),
          expenses: Array.isArray(loaded.expenses) ? loaded.expenses.map((expense) => ({
            supplier: expense.supplier || '',
            bill: expense.bill || '',
            amount: String(expense.amount || 0)
          })) : []
        });
      } else {
        setReport(EMPTY_CLOSING_REPORT(reportDate));
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to load the daily closing report.');
    } finally {
      setLoading(false);
    }
  };

  const getMonthRange = (value) => {
    if (!/^\d{4}-\d{2}$/.test(value)) throw new Error('Month must use YYYY-MM format.');
    const [year, monthNumber] = value.split('-').map(Number);
    if (monthNumber < 1 || monthNumber > 12) throw new Error('Enter a valid month.');
    const from = `${value}-01`;
    const to = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
    return { from, to };
  };

  const loadMonthlyReports = async () => {
    setLoading(true);
    setError('');
    try {
      const range = getMonthRange(month);
      setReports(await getJson(`/closing-reports?from=${range.from}&to=${range.to}`));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load monthly closing reports.');
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDailyReport(appliedDate); }, [appliedDate]);
  useEffect(() => { if (view === 'monthly') loadMonthlyReports(); }, [view, month]);

  const updatePrimaryField = (field, value) => {
    setReport((current) => {
      const next = { ...current, [field]: value };
      const cash = Number(next.cashSales) || 0;
      const online = Number(next.onlineSales) || 0;
      const expenses = Number(next.expensesTotal) || 0;
      if (field === 'cashSales' || field === 'onlineSales') next.sales = String(cash + online);
      if (field === 'openingCash' || field === 'cashSales' || field === 'onlineSales') {
        next.endingCash = String((Number(next.openingCash) || 0) + cash - expenses);
      }
      return next;
    });
  };

  const updateExpense = (index, field, value) => {
    setReport((current) => {
      const expenses = current.expenses.map((expense, expenseIndex) =>
        expenseIndex === index ? { ...expense, [field]: value } : expense
      );
      const expenseTotal = expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
      return {
        ...current,
        expenses,
        expensesTotal: String(expenseTotal),
        endingCash: String((Number(current.openingCash) || 0) + (Number(current.cashSales) || 0) - expenseTotal)
      };
    });
  };

  const removeExpense = (index) => {
    setReport((current) => {
      const expenses = current.expenses.filter((_expense, expenseIndex) => expenseIndex !== index);
      const expenseTotal = expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
      return {
        ...current,
        expenses,
        expensesTotal: String(expenseTotal),
        endingCash: String((Number(current.openingCash) || 0) + (Number(current.cashSales) || 0) - expenseTotal)
      };
    });
  };

  const updateTotalField = (field, value) => {
    setReport((current) => {
      const next = { ...current, [field]: value };
      if (field === 'expensesTotal') {
        next.endingCash = String((Number(next.openingCash) || 0) + (Number(next.cashSales) || 0) - (Number(value) || 0));
      }
      return next;
    });
  };

  const saveDailyReport = async () => {
    if (loading || saving) return;
    const amountFields = ['openingCash', 'cashSales', 'onlineSales', 'sales', 'expensesTotal', 'endingCash'];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !validatePurchaseDate(date)) {
      setError('Report date must be a valid date in YYYY-MM-DD format.');
      return;
    }
    if (date !== appliedDate) {
      setError('Load the selected report date before saving.');
      return;
    }
    const payload = { ...report, date };
    for (const field of amountFields) {
      const value = Number(payload[field]);
      if (!Number.isFinite(value) || value < 0 || value > 9999999999.99 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) {
        setError(`${field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)} must be non-negative with at most two decimal places.`);
        return;
      }
      payload[field] = value;
    }
    if (payload.expenses.some((expense) =>
      expense.supplier.length > 150 || expense.bill.length > 100
      || !Number.isFinite(Number(expense.amount)) || Number(expense.amount) < 0
      || Number(expense.amount) > 9999999999.99
      || Math.abs(Number(expense.amount) * 100 - Math.round(Number(expense.amount) * 100)) > 1e-6
    )) {
      setError('Check each bill amount and supplier name.');
      return;
    }
    payload.expenses = payload.expenses.map((expense) => ({ ...expense, amount: Number(expense.amount) || 0 }));
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await postJson('/closing-reports', payload);
      setReport({
        ...saved,
        openingCash: String(saved.openingCash),
        cashSales: String(saved.cashSales),
        onlineSales: String(saved.onlineSales),
        sales: String(saved.sales),
        expensesTotal: String(saved.expensesTotal),
        endingCash: String(saved.endingCash),
        expenses: (saved.expenses || []).map((expense) => ({ ...expense, amount: String(expense.amount) }))
      });
      setNotice(`Daily report for ${date} saved and shared with desktop.`);
    } catch (requestError) {
      setError(requestError.message || 'Unable to save the daily closing report.');
    } finally {
      setSaving(false);
    }
  };

  const monthTotals = reports.reduce((totals, item) => ({
    cash: totals.cash + Number(item.cashSales || 0),
    online: totals.online + Number(item.onlineSales || 0),
    expenses: totals.expenses + Number(item.expensesTotal || 0),
    sales: totals.sales + Number(item.sales || 0)
  }), { cash: 0, online: 0, expenses: 0, sales: 0 });

  return (
    <ScrollView
      contentContainerStyle={styles.tabContent}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={view === 'daily' ? () => loadDailyReport(appliedDate) : loadMonthlyReports} tintColor={RED} />}
    >
      <Text style={styles.pageTitle}>Closing reports</Text>
      <Text style={styles.pageHint}>Daily entry and monthly summaries are shared with the desktop app.</Text>
      <View style={styles.closingModeBar}>
        { [['daily', 'Daily Report'], ['monthly', 'Monthly Summary']].map(([key, label]) => (
          <Pressable key={key} onPress={() => setView(key)} style={[styles.closingModeButton, view === key && styles.closingModeButtonActive]}>
            <Text style={[styles.closingModeText, view === key && styles.closingModeTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <View style={styles.error}><Text style={styles.errorTitle}>Closing report issue</Text><Text style={styles.errorText}>{error}</Text></View> : null}
      {notice ? <Text style={styles.closingNotice}>{notice}</Text> : null}

      {view === 'daily' ? (
        <>
          <View style={styles.closingCard}>
            <Text style={styles.sectionTitle}>Daily Closing Report</Text>
            <Text style={styles.fieldLabel}>REPORT DATE (YYYY-MM-DD)</Text>
            <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor="#667085" style={styles.dateInput} />
            <Pressable disabled={loading} onPress={() => setAppliedDate(date)} style={[styles.filterButton, loading && styles.disabledButton]}><Text style={styles.filterButtonText}>Load Date</Text></Pressable>
            {[
              ['openingCash', 'Opening Cash'],
              ['cashSales', 'Cash Sales'],
              ['onlineSales', 'Online Sales'],
              ['sales', 'Total Sales'],
              ['expensesTotal', 'Total Expenses'],
              ['endingCash', 'Ending Cash']
            ].map(([field, label]) => (
              <View key={field} style={styles.closingField}>
                <Text style={styles.fieldLabel}>{label.toUpperCase()} (RS)</Text>
                <TextInput
                  value={report[field]}
                  onChangeText={(value) => ['openingCash', 'cashSales', 'onlineSales'].includes(field)
                    ? updatePrimaryField(field, value)
                    : updateTotalField(field, value)}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#667085"
                  style={styles.dateInput}
                />
              </View>
            ))}
          </View>

          <View style={styles.closingCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Grocery Purchases / Bills</Text>
              <Pressable
                onPress={() => setReport((current) => ({ ...current, expenses: [...current.expenses, { supplier: '', bill: '', amount: '0' }] }))}
                style={styles.closingAddButton}
              >
                <Text style={styles.filterButtonText}>+ Add</Text>
              </Pressable>
            </View>
            {report.expenses.map((expense, index) => (
              <View key={`${index}-${expense.bill}`} style={styles.closingExpenseCard}>
                <TextInput value={expense.supplier} onChangeText={(value) => updateExpense(index, 'supplier', value)} placeholder="Supplier / store" placeholderTextColor="#667085" style={styles.dateInput} />
                <View style={styles.closingExpenseActions}>
                  <TextInput value={expense.amount} onChangeText={(value) => updateExpense(index, 'amount', value)} keyboardType="decimal-pad" placeholder="Bill amount (Rs.)" placeholderTextColor="#667085" style={[styles.dateInput, { flex: 1 }]} />
                  <Pressable onPress={() => removeExpense(index)} style={styles.closingRemoveButton}>
                    <Text style={styles.filterButtonText}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            ))}
            <Pressable disabled={saving || loading} onPress={saveDailyReport} style={[styles.filterButton, (saving || loading) && styles.disabledButton]}>
              <Text style={styles.filterButtonText}>{saving ? 'Saving…' : loading ? 'Loading…' : 'Save Daily Report'}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <View style={styles.closingCard}>
            <Text style={styles.fieldLabel}>FILTER MONTH (YYYY-MM)</Text>
            <TextInput value={month} onChangeText={setMonth} placeholder="YYYY-MM" placeholderTextColor="#667085" style={styles.dateInput} />
            <Pressable onPress={loadMonthlyReports} style={styles.filterButton}><Text style={styles.filterButtonText}>Filter Month</Text></Pressable>
          </View>
          <View style={styles.closingTotalsGrid}>
            {[
              ['CASH SALES', monthTotals.cash],
              ['ONLINE SALES', monthTotals.online],
              ['TOTAL EXPENSES', monthTotals.expenses],
              ['TOTAL SALES', monthTotals.sales]
            ].map(([label, value]) => (
              <View key={label} style={styles.closingTotalCard}>
                <Text style={styles.fieldLabel}>{label}</Text>
                <Text style={styles.closingTotalValue}>{formatMoney(value)}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.sectionTitle}>Daily reports · {reports.length}</Text>
          {reports.map((item) => (
            <View key={item.date} style={styles.closingReportRow}>
              <View style={styles.closingReportMeta}>
                <Text style={styles.inventoryName}>{item.date}</Text>
                <Text style={styles.inventoryMeta}>Opening Cash {formatMoney(item.openingCash)}</Text>
                <Text style={styles.inventoryMeta}>Cash {formatMoney(item.cashSales)} · Online {formatMoney(item.onlineSales)}</Text>
                <Text style={styles.inventoryMeta}>Expenses {formatMoney(item.expensesTotal)} · Total {formatMoney(item.sales)}</Text>
              </View>
              <Pressable onPress={() => setSelectedReport(item)} style={styles.closingDetailsButton}>
                <Text style={styles.filterButtonText}>See details</Text>
              </Pressable>
            </View>
          ))}
          {!loading && !reports.length ? <View style={styles.empty}><Text style={styles.emptyTitle}>No saved reports</Text><Text style={styles.emptyText}>Save a daily closing report to see it here.</Text></View> : null}
        </>
      )}

      <Modal visible={Boolean(selectedReport)} animationType="slide" transparent onRequestClose={() => setSelectedReport(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Closing Report · {selectedReport?.date}</Text>
              <Pressable onPress={() => setSelectedReport(null)} hitSlop={10}><Text style={styles.modalClose}>Close</Text></Pressable>
            </View>
            {selectedReport ? (
              <ScrollView style={{ maxHeight: 520 }}>
                {[
                  ['Opening Cash', selectedReport.openingCash],
                  ['Cash Sales', selectedReport.cashSales],
                  ['Online Sales', selectedReport.onlineSales],
                  ['Total Sales', selectedReport.sales],
                  ['Total Expenses', selectedReport.expensesTotal],
                  ['Ending Cash', selectedReport.endingCash]
                ].map(([label, value]) => (
                  <View key={label} style={styles.totalsRow}><Text style={styles.totalsLabel}>{label}</Text><Text style={styles.totalsValue}>{formatMoney(value)}</Text></View>
                ))}
                <View style={styles.modalDivider} />
                <Text style={styles.fieldLabel}>GROCERY PURCHASES / BILLS</Text>
                {(selectedReport.expenses || []).map((expense, index) => (
                  <View key={`${index}-${expense.bill}`} style={styles.lineRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineName}>{expense.supplier || 'Supplier not specified'}</Text>
                    </View>
                    <Text style={styles.lineTotal}>Bill {formatMoney(expense.amount)}</Text>
                  </View>
                ))}
                <View style={styles.totalsRow}><Text style={styles.grandLabel}>Bills Total</Text><Text style={styles.grandValue}>{formatMoney((selectedReport.expenses || []).reduce((sum, expense) => sum + Number(expense.amount || 0), 0))}</Text></View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [data, setData] = useState({
    sales: 0,
    count: 0,
    orders: [],
    cashSales: 0,
    onlineSales: 0,
    cardSales: 0,
    deliveryCharges: 0,
    serviceCharges: 0
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailOrder, setDetailOrder] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState('');
  const [sales, setSales] = useState({
    totalSales: 0,
    orderCount: 0,
    cashSales: 0,
    onlineSales: 0,
    cardSales: 0,
    deliveryCharges: 0,
    serviceCharges: 0,
    items: []
  });
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesError, setSalesError] = useState('');
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [purchaseFrom, setPurchaseFrom] = useState('');
  const [purchaseTo, setPurchaseTo] = useState('');

  const loadDashboard = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const date = today();
      const [sales, count, orders] = await Promise.all([
        getJson(`/orders/sales?date=${date}`),
        getJson(`/orders/count?date=${date}`),
        getJson(`/orders?date=${date}`)
      ]);
      await notifyNewOrders(orders);
      setData({ sales: sales.totalSales, count: count.orderCount, orders, ...summarizeOrders(orders) });
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to reach the backend');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openOrderDetail = async (orderId) => {
    setDetailVisible(true);
    setDetailLoading(true);
    setDetailError('');
    setDetailOrder(null);
    try {
      const order = await getJson(`/orders/${orderId}`);
      setDetailOrder(order);
    } catch (requestError) {
      setDetailError(requestError.message || 'Unable to load order details');
    } finally {
      setDetailLoading(false);
    }
  };

  const loadInventory = async () => {
    setInventoryLoading(true);
    try { setInventory(await getJson('/inventory')); setInventoryError(''); }
    catch (requestError) { setInventoryError(requestError.message || 'Unable to load inventory'); }
    finally { setInventoryLoading(false); }
  };

  const loadSales = async (start = from, end = to) => {
    if (typeof start !== 'string' || typeof end !== 'string') {
      setSalesError('Choose valid dates in YYYY-MM-DD format.');
      return;
    }
    const reportFrom = start || today();
    const reportTo = end || today();
    if (!validatePurchaseDate(reportFrom) || !validatePurchaseDate(reportTo)) {
      setSalesError('Enter valid dates in YYYY-MM-DD format.');
      return;
    }
    if (reportFrom > reportTo) {
      setSalesError('The From date must not be after the To date.');
      return;
    }
    if (reportFrom !== from) setFrom(reportFrom);
    if (reportTo !== to) setTo(reportTo);
    setSalesLoading(true);
    try {
      const query = `?from=${encodeURIComponent(reportFrom)}&to=${encodeURIComponent(reportTo)}`;
      const [summary, count, items, orders] = await Promise.all([
        getJson(`/orders/sales${query}`),
        getJson(`/orders/count${query}`),
        getJson(`/orders/item-sales${query}`),
        getJson(`/orders${query}`)
      ]);
      if (!Array.isArray(items) || !Array.isArray(orders)
          || orders.some((order) => !order || typeof order !== 'object')
          || !summary || typeof summary !== 'object'
          || !count || typeof count !== 'object') {
        throw new Error('The sales report response was invalid. Please try again.');
      }
      setSales({
        totalSales: Number(summary.totalSales) || 0,
        orderCount: Number(count.orderCount) || 0,
        ...summarizeOrders(orders),
        items
      });
      setSalesError('');
    } catch (requestError) { setSalesError(requestError.message || 'Unable to load sales'); }
    finally { setSalesLoading(false); }
  };

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Notifications.requestPermissionsAsync();
      if (Platform.OS === 'android') Notifications.setNotificationChannelAsync('orders', { name: 'Orders', importance: Notifications.AndroidImportance.HIGH });
    }
    loadDashboard();
    loadInventory();
    loadSales();
    const timer = setInterval(() => loadDashboard(), POLL_MS);
    return () => clearInterval(timer);
  }, []);

  if (loading) return <View style={styles.loading}><ActivityIndicator size="large" color={RED} /><Text style={styles.loadingText}>Connecting to Pizza Club...</Text></View>;

  const content = activeTab === 'closing'
    ? <ClosingReportsTab />
    : activeTab === 'purchases'
    ? <ItemPurchasesTab
        from={purchaseFrom}
        to={purchaseTo}
        setFrom={setPurchaseFrom}
        setTo={setPurchaseTo}
      />
    : activeTab === 'inventory'
    ? <InventoryTab inventory={inventory} loading={inventoryLoading} error={inventoryError} onRefresh={loadInventory} />
    : activeTab === 'sales'
      ? <SalesTab
          sales={sales}
          loading={salesLoading}
          error={salesError}
          from={from}
          to={to}
          setFrom={setFrom}
          setTo={setTo}
          onLoad={loadSales}
        />
      : (
    <FlatList
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} tintColor={RED} />}
      ListHeaderComponent={(
        <>
          <View style={styles.header}>
            <PizzaClubLogoBadge size={58} />
            <View style={styles.headerTitleBox}>
              <Text style={styles.title}>PIZZA CLUB</Text>
              <Text style={styles.subtitle}>RESTAURANT MONITOR</Text>
            </View>
            <View style={styles.live}><View style={styles.liveDot} /><Text style={styles.liveText}>LIVE</Text></View>
          </View>
          <Text style={styles.date}>{new Date().toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          {error ? <Pressable onPress={() => loadDashboard(true)} style={styles.error}><Text style={styles.errorTitle}>Connection issue</Text><Text style={styles.errorText}>{error}. Tap to retry.</Text></Pressable> : null}
          <View style={styles.metrics}>
            <View style={[styles.metric, styles.salesMetric]}><Text style={[styles.metricLabel, styles.metricLabelLight]}>TOTAL SALES</Text><Text style={styles.salesValue}>{formatMoney(data.sales)}</Text><Text style={[styles.metricHint, styles.metricHintLight]}>Today</Text></View>
            <View style={[styles.metric, styles.ordersMetric]}><Text style={styles.metricLabel}>TOTAL ORDERS</Text><Text style={styles.ordersValue}>{data.count}</Text><Text style={styles.metricHint}>Today</Text></View>
          </View>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Today’s sales breakdown</Text></View>
          <View style={styles.reportBreakdowns}>
            <View style={styles.reportBreakdownRow}>
              <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>CASH SALES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(data.cashSales)}</Text></View>
              <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>ONLINE SALES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(data.onlineSales)}</Text></View>
            </View>
            <View style={styles.reportBreakdownRow}>
              <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>CARD SALES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(data.cardSales)}</Text></View>
              <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>DELIVERY CHARGES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(data.deliveryCharges)}</Text></View>
            </View>
            <View style={styles.reportBreakdownCard}><Text style={styles.fieldLabel}>SERVICE CHARGES</Text><Text style={styles.reportBreakdownValue}>{formatMoney(data.serviceCharges)}</Text></View>
          </View>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent orders</Text><Text style={styles.sectionCount}>{data.orders.length} today  ·  tap for details</Text></View>
        </>
      )}
      data={data.orders}
      keyExtractor={(item) => String(item.orderId)}
      renderItem={({ item }) => (
        <Pressable style={({ pressed }) => [styles.orderRow, pressed && styles.orderRowPressed]} onPress={() => openOrderDetail(item.orderId)}>
          <View style={styles.orderBadge}><Text style={styles.orderBadgeText}>#{item.orderId}</Text></View>
          <View style={styles.orderInfo}><Text style={styles.orderNo}>{item.orderNo || 'Order'}</Text><Text style={styles.orderMeta}>{item.customerName || 'Walk-in'}  ·  {item.orderType || 'Dine In'}</Text></View>
          <Text style={styles.orderTotal}>{formatMoney(item.totalAmount)}</Text>
        </Pressable>
      )}
      ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>No orders yet</Text><Text style={styles.emptyText}>New orders will appear here automatically.</Text></View>}
    />
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={PAGE_BG} />
      {content}
      <View style={styles.tabBar}>
        {[['dashboard', 'Dashboard'], ['inventory', 'Inventory'], ['purchases', 'Purchases'], ['sales', 'Sales'], ['closing', 'Closing']].map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => {
              if (key === 'sales') {
                const date = today();
                const start = from || date;
                const end = to || date;
                setFrom(start);
                setTo(end);
                loadSales(start, end);
              } else if (key === 'purchases') {
                setPurchaseFrom(monthStart());
                setPurchaseTo(today());
              }
              setActiveTab(key);
            }}
            style={[styles.tabButton, activeTab === key && styles.tabButtonActive]}
          >
            <Text style={[styles.tabLabel, activeTab === key && styles.tabLabelActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <OrderDetailModal
        visible={detailVisible}
        onClose={() => setDetailVisible(false)}
        loading={detailLoading}
        error={detailError}
        order={detailOrder}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PAGE_BG },
  content: { padding: 22, paddingBottom: 36 },
  tabContent: { padding: 22, paddingBottom: 100 },
  purchaseContent: { padding: 18, paddingBottom: 110 },
  pageTitle: { color: TEXT_PRIMARY, fontSize: 25, fontWeight: '800', marginTop: 12 },
  pageHint: { color: '#52606d', fontSize: 13, marginTop: 6, marginBottom: 20 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PAGE_BG },
  loadingText: { marginTop: 14, color: TEXT_PRIMARY, fontSize: 15 },

  logoRing: { backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: GOLD_BRIGHT },
  logoDome: { backgroundColor: RED_DARK, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: GOLD_BRIGHT, overflow: 'hidden' },
  logoWordmark: { color: '#ffffff', fontWeight: '900', letterSpacing: 0.3 },
  logoBanner: { position: 'absolute', bottom: 6, backgroundColor: RED, paddingHorizontal: 4, borderRadius: 2 },
  logoBannerText: { color: '#fff', fontSize: 7, fontWeight: '900', letterSpacing: 1 },

  header: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 12 },
  headerTitleBox: { flex: 1 },
  title: { color: GOLD_BRIGHT, fontSize: 19, fontWeight: '800', letterSpacing: 0.5 },
  subtitle: { color: RED, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  date: { color: '#52606d', fontSize: 14, marginTop: 12 },
  live: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: '#d6dce5' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#39a96b', marginRight: 6 },
  liveText: { color: '#236b3b', fontSize: 11, fontWeight: '800' },
  metrics: { flexDirection: 'row', gap: 12, marginTop: 24 },
  metric: { flex: 1, minHeight: 132, borderRadius: 18, padding: 18, justifyContent: 'space-between', borderWidth: 1 },
  salesMetric: { backgroundColor: RED, borderColor: RED_DARK },
  ordersMetric: { backgroundColor: CARD, borderColor: '#d6dce5' },
  reportMetrics: { flexDirection: 'row', gap: 12, marginTop: 20 },
  reportMetric: { flex: 1, minHeight: 112, borderRadius: 16, padding: 16, justifyContent: 'space-between', borderWidth: 1 },
  reportBreakdowns: { gap: 10, marginTop: 10 },
  reportBreakdownRow: { flexDirection: 'row', gap: 10 },
  reportBreakdownCard: { flex: 1, backgroundColor: CARD, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#d6dce5' },
  reportBreakdownValue: { color: GOLD_BRIGHT, fontSize: 18, fontWeight: '800', marginTop: 6 },
  closingModeBar: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  closingModeButton: { flex: 1, paddingVertical: 11, alignItems: 'center', backgroundColor: CARD, borderRadius: 9, borderWidth: 1, borderColor: '#d6dce5' },
  closingModeButtonActive: { backgroundColor: RED_DARK, borderColor: GOLD },
  closingModeText: { color: '#52606d', fontSize: 12, fontWeight: '800' },
  closingModeTextActive: { color: '#ffffff' },
  closingCard: { backgroundColor: CARD, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#d6dce5', marginBottom: 12 },
  closingField: { marginTop: 10 },
  closingNotice: { color: '#236b3b', backgroundColor: '#edf7ef', borderColor: '#b8d9c0', borderWidth: 1, padding: 11, borderRadius: 9, marginBottom: 12, fontSize: 12 },
  closingExpenseCard: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#d6dce5', borderRadius: 10, padding: 10, gap: 8, marginTop: 9 },
  closingExpenseActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  closingAddButton: { backgroundColor: RED, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 13 },
  closingRemoveButton: { backgroundColor: RED_DARK, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12 },
  closingTotalsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 20 },
  closingTotalCard: { width: '47%', minHeight: 82, backgroundColor: CARD, borderWidth: 1, borderColor: '#d6dce5', borderRadius: 12, padding: 12 },
  closingTotalValue: { color: GOLD_BRIGHT, fontSize: 18, fontWeight: '900', marginTop: 7 },
  closingReportRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#d6dce5', marginTop: 8 },
  closingReportMeta: { flex: 1, paddingRight: 8 },
  closingDetailsButton: { backgroundColor: RED, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 10 },
  metricLabel: { color: '#52606d', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  metricLabelLight: { color: '#ffffff' },
  salesValue: { color: '#fff', fontSize: 23, fontWeight: '800' },
  ordersValue: { color: GOLD_BRIGHT, fontSize: 36, fontWeight: '800' },
  metricHint: { color: '#52606d', fontSize: 12 },
  metricHintLight: { color: '#ffffff' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 30, marginBottom: 12 },
  sectionTitle: { color: TEXT_PRIMARY, fontSize: 20, fontWeight: '800' },
  sectionCount: { color: '#52606d', fontSize: 13 },
  orderRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 14, padding: 13, marginBottom: 9, borderWidth: 1, borderColor: '#d6dce5' },
  orderRowPressed: { backgroundColor: '#f3f5f7' },
  orderBadge: { width: 42, height: 42, borderRadius: 12, backgroundColor: RED_DARK, alignItems: 'center', justifyContent: 'center' },
  orderBadgeText: { color: '#ffffff', fontWeight: '800', fontSize: 12 },
  orderInfo: { flex: 1, marginLeft: 12 },
  orderNo: { color: TEXT_PRIMARY, fontSize: 15, fontWeight: '800' },
  orderMeta: { color: '#52606d', fontSize: 12, marginTop: 4 },
  orderTotal: { color: GOLD_BRIGHT, fontSize: 14, fontWeight: '800' },
  inventoryRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 14, padding: 15, marginBottom: 9, borderWidth: 1, borderColor: '#d6dce5' },
  inventoryRowLow: { borderColor: RED, backgroundColor: '#fef2f2' },
  inventoryInfo: { flex: 1 },
  inventoryName: { color: TEXT_PRIMARY, fontSize: 15, fontWeight: '800' },
  inventoryMeta: { color: '#52606d', fontSize: 12, marginTop: 5 },
  inventoryQuantity: { color: GOLD_BRIGHT, fontSize: 22, fontWeight: '800' },
  inventoryQuantityLow: { color: RED_DARK },
  salesRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 14, padding: 15, marginBottom: 9, borderWidth: 1, borderColor: '#d6dce5' },
  dateFilters: { backgroundColor: CARD, borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#d6dce5' },
  dateField: { marginBottom: 10 },
  fieldLabel: { color: '#52606d', fontSize: 11, fontWeight: '800', marginBottom: 5, textTransform: 'uppercase' },
  dateInput: { color: TEXT_PRIMARY, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 11, paddingVertical: 9, fontSize: 14 },
  filterButton: { backgroundColor: RED, borderRadius: 9, paddingVertical: 11, alignItems: 'center', marginTop: 2 },
  filterButtonText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  purchaseSectionLabel: { color: '#52606d', fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginTop: 10, marginBottom: 9 },
  purchaseItemList: { gap: 9, paddingBottom: 5 },
  purchaseItemButton: { minWidth: 92, maxWidth: 150, backgroundColor: CARD, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#d6dce5', alignItems: 'center', justifyContent: 'center' },
  purchaseItemAdd: { backgroundColor: '#fff8e8', borderStyle: 'dashed', borderColor: GOLD },
  purchaseItemAddText: { color: GOLD_BRIGHT, fontSize: 13, fontWeight: '800' },
  purchaseItemSelected: { backgroundColor: '#fff3d4', borderColor: GOLD },
  purchaseItemName: { color: TEXT_PRIMARY, fontSize: 13, fontWeight: '800' },
  purchaseHistoryHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 11 },
  purchaseAddButton: { backgroundColor: RED, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 13 },
  purchaseAddButtonText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  disabledButton: { opacity: 0.45 },
  purchaseFilterCard: { backgroundColor: CARD, borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#d6dce5', gap: 9 },
  purchaseFilterActions: { flexDirection: 'row', gap: 9, marginTop: 3 },
  clearFilterButton: { flex: 1, backgroundColor: '#475467', borderRadius: 9, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  deleteItemButton: { flex: 1, backgroundColor: RED_DARK, borderRadius: 9, paddingVertical: 11, paddingHorizontal: 10, alignItems: 'center' },
  purchaseTotalCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff8e8', borderRadius: 14, borderWidth: 1, borderColor: '#e5c46b', padding: 15, marginTop: 12, marginBottom: 12 },
  purchaseTotalLabel: { color: GOLD_BRIGHT, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  purchaseTotalHint: { color: '#52606d', fontSize: 11, marginTop: 5 },
  purchaseTotalValue: { color: GOLD_BRIGHT, fontSize: 18, fontWeight: '900', marginLeft: 8 },
  purchaseRecord: { flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 12, padding: 13, marginBottom: 8, borderWidth: 1, borderColor: '#d6dce5' },
  purchaseRecordMain: { flex: 1 },
  purchaseRecordDate: { color: TEXT_PRIMARY, fontSize: 13, fontWeight: '800' },
  purchaseRecordQty: { color: '#52606d', fontSize: 11, marginTop: 4 },
  purchaseRecordUnitPrice: { color: '#52606d', fontSize: 11, marginTop: 3 },
  purchaseRecordPaid: { color: GOLD_BRIGHT, fontSize: 14, fontWeight: '800' },
  purchaseModalScroll: { flexGrow: 1, justifyContent: 'flex-end' },
  unitPicker: { gap: 8, paddingVertical: 4 },
  unitButton: { paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 9 },
  unitButtonSelected: { backgroundColor: RED_DARK, borderColor: GOLD },
  unitButtonText: { color: '#52606d', fontSize: 12, fontWeight: '700' },
  unitButtonTextSelected: { color: '#ffffff' },
  unitPricePreview: { color: GOLD_BRIGHT, fontSize: 13, fontWeight: '800', marginTop: 7, marginBottom: 9 },
  modalErrorText: { color: RED_DARK, fontSize: 13, marginVertical: 8 },
  tabBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#d6dce5', paddingBottom: 8, paddingTop: 7 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 9, marginHorizontal: 2, borderRadius: 9 },
  tabButtonActive: { backgroundColor: RED_DARK },
  tabLabel: { color: '#52606d', fontSize: 12, fontWeight: '700' },
  tabLabelActive: { color: '#ffffff' },
  empty: { alignItems: 'center', padding: 28, backgroundColor: CARD, borderRadius: 14 },
  emptyTitle: { color: TEXT_PRIMARY, fontSize: 16, fontWeight: '800' },
  emptyText: { color: '#52606d', marginTop: 6, fontSize: 13 },
  error: { backgroundColor: '#fef2f2', borderRadius: 14, padding: 13, marginTop: 18, borderWidth: 1, borderColor: '#f0b4b4' },
  errorTitle: { color: RED_DARK, fontWeight: '800' },
  errorText: { color: '#52606d', marginTop: 4, fontSize: 13 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: CARD, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  modalTitle: { color: GOLD_BRIGHT, fontSize: 17, fontWeight: '800' },
  modalClose: { color: RED_DARK, fontWeight: '700' },
  modalMeta: { color: '#52606d', fontSize: 12, marginTop: 2 },
  modalDivider: { height: 1, backgroundColor: '#d6dce5', marginVertical: 12 },
  lineRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  lineName: { color: TEXT_PRIMARY, fontSize: 14, fontWeight: '700' },
  lineQty: { color: '#52606d', fontSize: 12, marginTop: 2 },
  lineTotal: { color: GOLD_BRIGHT, fontSize: 14, fontWeight: '800' },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  totalsLabel: { color: '#52606d', fontSize: 13 },
  totalsValue: { color: TEXT_PRIMARY, fontSize: 13, fontWeight: '700' },
  grandLabel: { color: TEXT_PRIMARY, fontSize: 16, fontWeight: '800', marginTop: 4 },
  grandValue: { color: GOLD_BRIGHT, fontSize: 18, fontWeight: '800', marginTop: 4 }
});