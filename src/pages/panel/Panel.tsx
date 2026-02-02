import React, { useEffect, useState } from 'react';

interface NetworkRequest {
  id: string;
  url: string;
  method: string;
  type: string;
  timestamp: string;
  timeStamp: number;
  content: string | null;
  contentType: string | null;
  size: number | null;
}

function App() {
  const [requests, setRequests] = useState<NetworkRequest[]>([]);
  const [currentTabId, setCurrentTabId] = useState<number | null>(null);
  const [filter, setFilter] = useState<string>('');

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        setCurrentTabId(tabs[0].id);

        chrome.runtime.sendMessage(
          { type: 'GET_REQUESTS', tabId: tabs[0].id },
          (response) => {
            if (response?.requests) {
              setRequests(response.requests);
            }
          }
        );
      }
    });

    const messageListener = (message: any) => {
      if (message.type === 'NETWORK_REQUEST') {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]?.id === message.tabId) {
            setRequests((prev) => {
              const existingIndex = prev.findIndex(r => r.id === message.request.id);
              if (existingIndex >= 0) {
                // Update existing request
                const newRequests = [...prev];
                newRequests[existingIndex] = message.request;
                return newRequests;
              } else {
                // Add new request
                return [...prev, message.request];
              }
            });
          }
        });
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, []);

  const handleClear = () => {
    if (currentTabId) {
      chrome.runtime.sendMessage(
        { type: 'CLEAR_REQUESTS', tabId: currentTabId },
        () => {
          setRequests([]);
        }
      );
    }
  };

  const handleDownload = (req: NetworkRequest) => {
    if (!req.content) return;

    const link = document.createElement('a');
    link.href = req.content;
    const filename = req.url.split('/').pop() || 'font-file';
    link.download = filename;
    link.click();
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return 'N/A';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const filteredRequests = requests.filter((req) =>
    req.url.toLowerCase().includes(filter.toLowerCase()) ||
    req.type.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div style={{ padding: '16px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ marginBottom: '16px', display: 'flex', gap: '8px', alignItems: 'center' }}>
        <h2 style={{ margin: 0, flex: 1 }}>Font Requests</h2>
        <button onClick={handleClear} style={{ padding: '6px 12px' }}>
          Clear
        </button>
      </div>

      <input
        type="text"
        placeholder="Filter by URL or type..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        style={{
          width: '100%',
          padding: '8px',
          marginBottom: '12px',
          border: '1px solid #ddd',
          borderRadius: '4px',
          boxSizing: 'border-box'
        }}
      />

      <div style={{ fontSize: '12px', color: '#666', marginBottom: '8px' }}>
        Total: {filteredRequests.length} font requests
      </div>

      <div style={{ maxHeight: 'calc(100vh - 160px)', overflowY: 'auto' }}>
        {filteredRequests.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#999' }}>
            No font requests captured yet
          </div>
        ) : (
          <div>
            {filteredRequests.map((req, index) => (
              <div
                key={`${req.id}-${index}`}
                style={{
                  padding: '12px',
                  marginBottom: '8px',
                  border: '1px solid #e0e0e0',
                  borderRadius: '4px',
                  backgroundColor: '#fafafa'
                }}
              >
                <div style={{
                  display: 'flex',
                  gap: '8px',
                  marginBottom: '4px',
                  fontSize: '11px',
                  flexWrap: 'wrap'
                }}>
                  <span style={{
                    padding: '2px 6px',
                    backgroundColor: '#007bff',
                    color: 'white',
                    borderRadius: '3px',
                    fontWeight: 'bold'
                  }}>
                    {req.method}
                  </span>
                  <span style={{
                    padding: '2px 6px',
                    backgroundColor: '#6c757d',
                    color: 'white',
                    borderRadius: '3px'
                  }}>
                    {req.type}
                  </span>
                  {req.size && (
                    <span style={{
                      padding: '2px 6px',
                      backgroundColor: '#28a745',
                      color: 'white',
                      borderRadius: '3px'
                    }}>
                      {formatSize(req.size)}
                    </span>
                  )}
                  <span style={{ color: '#666', marginLeft: 'auto' }}>
                    {req.timestamp}
                  </span>
                </div>
                <div style={{
                  fontSize: '13px',
                  wordBreak: 'break-all',
                  color: '#333',
                  marginBottom: '8px'
                }}>
                  {req.url}
                </div>
                {req.contentType && (
                  <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>
                    Type: {req.contentType}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => handleDownload(req)}
                    disabled={!req.content}
                    style={{
                      padding: '4px 12px',
                      fontSize: '12px',
                      backgroundColor: req.content ? '#007bff' : '#ccc',
                      color: 'white',
                      border: 'none',
                      borderRadius: '3px',
                      cursor: req.content ? 'pointer' : 'not-allowed'
                    }}
                  >
                    {req.content ? 'Download' : 'Loading...'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;