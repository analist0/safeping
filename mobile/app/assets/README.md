# SafePing Mobile Assets

This directory contains asset files for the mobile app.

## Required Assets

Create the following placeholder images:

### icon.png (1024x1024)
App icon for iOS and Android home screens.
- Red background (#dc2626)
- White shield or ping icon

### splash.png (1242x2436)
Splash screen image.
- Red background (#dc2626)
- SafePing logo centered

### adaptive-icon.png (1024x1024)
Android adaptive icon.
- Same as icon.png

### favicon.png (48x48)
Web favicon.
- Simplified version of icon

### notification-icon.png (24x24)
Notification bar icon (Android).
- White icon on transparent background

### notification.wav
Custom notification sound (optional).

## Creating Placeholder Assets

For development, you can create simple placeholder images:

1. **Using a graphics tool** (Photoshop, Figma, etc.):
   - Create a red square (#dc2626)
   - Add white text "SP" or a shield icon

2. **Using online tools**:
   - Canva, Figma, or similar
   - Create 1024x1024 red square with white text

3. **Using placeholder services**:
   - For testing, any PNG image will work
   - Rename to match expected filenames

## Asset Bundle

Assets are bundled automatically by Expo. Ensure all images are in this directory
and referenced correctly in `app.json`.
