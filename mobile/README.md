# Pizza Club Monitor

Cross-platform Expo app for today's sales and orders, inventory, and item purchase history.

## Run it

```text
npm install
npm start
```

Scan the QR code with Expo Go, or use `npm run android` / `npm run ios`.

The app uses the deployed API by default. To point it elsewhere, set `EXPO_PUBLIC_API_URL` before starting Expo. It polls every 30 seconds while open and sends a local notification when it detects a new order. Notification permissions must be allowed on the phone.

The **Purchases** tab lets you add items and purchase records, choose a unit (packet, kg, g, L, mL, piece, or box), calculate price per unit from the full purchase price, filter records by date, and view the total for the selected range. Purchase dates default to the current local date. Purchase history defaults to the current calendar month (month start through today), so its total starts over each month without deleting older records. Enter a custom date range or use **Show All** to view older history. These records are shared with the desktop app through the backend. Deploy the updated backend before using this screen in a rebuilt APK.

The **Dashboard** shows today's total sales, order count, and cash/online/card sales with delivery and service charges. The **Sales** tab defaults to the current local date and shows the same breakdown plus item sales for the selected date range.

## Build an Android APK

Install dependencies, then run `npx eas-cli login` and `npx eas build --platform android --profile preview`. EAS will return a download link for the APK after the cloud build finishes.