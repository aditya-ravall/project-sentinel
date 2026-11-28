# Install the Project Sentinel Chromium Adapter

1. In the repository root, run `npm run build`.
2. Open `chrome://extensions` in Chrome or a compatible Chromium browser.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Choose the generated `dist/chromium-extension` directory.
6. Open the Sentinel toolbar icon and select **Open enforcement dashboard**.
7. Import a policy JSON exported from the PWA, or load the sample policy.
8. Select **Validate & preview**. Review the rules and limitations.
9. Choose **Approve & deploy policy** and confirm the browser deployment prompt.

Sentinel uses `storage` and `declarativeNetRequest`. Chromium will display the DNR permission warning. The extension does not request broad host permissions, cookies, history, tabs, scripting or matched-rule feedback.

To remove Sentinel's rules, use **Disable Sentinel rules** in the extension dashboard. To revert to the previous successful managed snapshot, use **Restore previous rule set**.

This is an unpacked development build. No Chrome Web Store or Edge Add-ons publication has occurred.

Project information: open the Founder story page in the extension dashboard, or visit https://adityaraval.in.
