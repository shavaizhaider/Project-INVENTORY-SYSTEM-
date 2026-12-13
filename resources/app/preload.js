const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("inventoryApi", {
  bootstrap: () => ipcRenderer.invoke("app:bootstrap"),
  saveCustomer: (payload) => ipcRenderer.invoke("customers:save", payload),
  deleteCustomer: (id) => ipcRenderer.invoke("customers:delete", { id }),
  saveVendor: (payload) => ipcRenderer.invoke("vendors:save", payload),
  deleteVendor: (id) => ipcRenderer.invoke("vendors:delete", { id }),
  saveProduct: (payload) => ipcRenderer.invoke("products:save", payload),
  deleteProduct: (id) => ipcRenderer.invoke("products:delete", { id }),
  createPurchase: (payload) => ipcRenderer.invoke("purchases:create", payload),
  createPurchaseInvoice: (payload) => ipcRenderer.invoke("purchases:create-invoice", payload),
  updatePurchase: (payload) => ipcRenderer.invoke("purchases:update", payload),
  deletePurchase: (id) => ipcRenderer.invoke("purchases:delete", { id }),
  createSale: (payload) => ipcRenderer.invoke("sales:create", payload),
  createSaleInvoice: (payload) => ipcRenderer.invoke("sales:create-invoice", payload),
  updateSale: (payload) => ipcRenderer.invoke("sales:update", payload),
  deleteSale: (id) => ipcRenderer.invoke("sales:delete", { id }),
  backupData: () => ipcRenderer.invoke("data:backup"),
  exportData: () => ipcRenderer.invoke("data:export"),
  exportReportPdf: (payload) => ipcRenderer.invoke("data:export-report-pdf", payload),
  exportReceiptPdf: (payload) => ipcRenderer.invoke("data:export-receipt-pdf", payload),
  printReceipt: (payload) => ipcRenderer.invoke("data:print-receipt", payload),
  importData: () => ipcRenderer.invoke("data:import"),
  openExternal: (url) => ipcRenderer.invoke("app:open-external", { url })
});
