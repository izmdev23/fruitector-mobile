The index screen will be the login screen. users can login and sign up in here. theres also an option 'Forgot Password'. clicking on it will redirect to another screen where they can change their password.

# Screens
1. Splash Screen view expo-splash-screen
2. Auth Screen
3. Sign Up Screen
4. Forgot Password Screen
5. User Dashboard Tabbed Views
    - Home Tab
        - Report of the Rip, Unripe, Overripe and Spoiled Category
        - Inventory Status 
        - Alerts / Notifications 
            - Loss Prediction:  e.g., “Mangoes nearing spoilage (2 days left)”
            - Low Stock Alert 
        - Quality Trend
        - Shelf-Life Report if applicable
        - Profit  Overview. 
    - Live Scan Tab
        - This feature is already implemented in the current codebase. Just add the lacking feautures
        - Create session
        - Enter Session
        - End Session
        - Add Session results to inventory
    - Inventory Tab
        - Time of  scanning
        - Age Tracking : “Day 3 since arrival”
        - Stock Alerts : “Low stock” or “Too many defects"
        - Quantity of mangoes per inventory batch
        - Quality of mangoes per batch
        - FIFO Indicator : 
            - 🔴 “PRIORITY SELL” → oldest batch 
            - 🟡 “NEXT”
            - 🟢 “NEW STOCK”
        - Expected shelf life of the mangoes
    - About Us Tab

# Scanning Workflow
- User must create a session before they can start scanning. They will enter the inventory name of the session
- After creating the session, users can enter the session to start scanning, or not enter for now. they can also end the session. The session state will be shown.
- When session is ended, the user has an option to delete the session or move the results to the inventory