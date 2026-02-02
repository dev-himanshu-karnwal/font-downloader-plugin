console.log('background script loaded');

chrome.runtime.onInstalled.addListener(() => {
    console.log('Extension installed');
});

chrome.action.onClicked.addListener((tab) => {
    console.log('Extension icon clicked', tab);

    chrome.sidePanel.setOptions({
        tabId: tab.id as number,
        path: 'src/pages/panel/index.html'
    })

    chrome.sidePanel.open({ tabId: tab.id as number });
});


// Store network requests per tab
const networkRequests = new Map<number, any[]>();

// Font-related MIME types and file extensions
const FONT_TYPES = ['font', 'woff', 'woff2', 'ttf', 'otf', 'eot'];
const FONT_MIME_TYPES = [
  'font/woff',
  'font/woff2',
  'font/ttf',
  'font/otf',
  'application/font-woff',
  'application/font-woff2',
  'application/x-font-woff',
  'application/x-font-ttf',
  'application/x-font-otf',
  'application/vnd.ms-fontobject'
];

// Helper function to check if URL is a font
function isFontRequest(url: string, type: string): boolean {
  const urlLower = url.toLowerCase();
  
  if (type === 'font') return true;
  if (FONT_TYPES.some(ext => urlLower.endsWith(`.${ext}`))) return true;
  if (urlLower.includes('/fonts/') || urlLower.includes('/font/')) return true;
  
  return false;
}

// Listen to network requests - filter only fonts
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    const tabId = details.tabId;
    if (tabId === -1) return;

    if (!isFontRequest(details.url, details.type)) {
      return;
    }

    if (!networkRequests.has(tabId)) {
      networkRequests.set(tabId, []);
    }

    const request = {
      id: details.requestId,
      url: details.url,
      method: details.method,
      type: details.type,
      timestamp: new Date(details.timeStamp).toLocaleTimeString(),
      timeStamp: details.timeStamp,
      content: null,
      contentType: null,
      size: null
    };

    networkRequests.get(tabId)!.push(request);

    // Fetch the font content
    fetch(details.url)
      .then(response => {
        const contentType = response.headers.get('content-type');
        return response.blob().then(blob => ({
          blob,
          contentType,
          size: blob.size
        }));
      })
      .then(({ blob, contentType, size }) => {
        // Convert blob to base64
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64data = reader.result as string;
          
          // Update the request with content
          const requests = networkRequests.get(tabId);
          if (requests) {
            const req = requests.find(r => r.id === details.requestId);
            if (req) {
              req.content = base64data;
              req.contentType = contentType;
              req.size = size;
              
              // Send update to sidepanel
              chrome.runtime.sendMessage({
                type: 'NETWORK_REQUEST',
                tabId: tabId,
                request: req
              }).catch(() => {});
            }
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(error => {
        console.error('Error fetching font:', error);
      });

      return undefined
  },
  { urls: ["<all_urls>"] }
);

// Handle messages from sidepanel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_REQUESTS') {
    const tabId = message.tabId;
    const requests = networkRequests.get(tabId) || [];
    sendResponse({ requests });
  } else if (message.type === 'CLEAR_REQUESTS') {
    const tabId = message.tabId;
    networkRequests.set(tabId, []);
    sendResponse({ success: true });
  }
  return true;
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  networkRequests.delete(tabId);
});