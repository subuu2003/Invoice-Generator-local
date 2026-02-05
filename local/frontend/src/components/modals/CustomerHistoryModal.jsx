// src/components/modals/CustomerHistoryModal.jsx
import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FiFileText, FiDownload, FiEye, FiTrash2, FiDollarSign, FiChevronUp, FiChevronDown } from "react-icons/fi";
import Pagination from "../Pagination";

export default function CustomerHistoryModal({
  customer,
  invoices = { data: [], pagination: { currentPage: 1, pageSize: 10, totalItems: 0, totalPages: 1 } },
  customerInvoices = [],
  historySort,
  setHistorySort,
  onRefresh = () => {},
  onDeleteInvoice = async () => false,
  onExportCSV = () => {},
  onNavigate = (p) => {},
  fmt = (v) => v,
  downloadHistoryExcel = () => {},
  onPageChange = () => {},
  onPageSizeChange = () => {},
  fetchCustomerInvoices = () => {},
}) {

    console.log("📄 HISTORY MODAL — PAGE =", invoices?.pagination?.currentPage);
  console.log("📦 ROW COUNT =", invoices?.data?.length);
  console.log("🔖 FIRST INVOICE =", invoices?.data?.[0]?.invoice_number);
  const navigate = useNavigate();
  const page = invoices.pagination || { currentPage: 1, pageSize: 10, totalItems: 0, totalPages: 1 };

  const totalPageAmount = useMemo(() => {
    let total = 0;
    (invoices.data || []).forEach((inv) => {
      total += parseFloat(inv.total_amount || inv.total || 0) || 0;
    });
    return total;
  }, [invoices.data]);

  async function handleDelete(invId) {
    if (!invId) return;
    if (!window.confirm("Delete this invoice permanently?")) return;
    const ok = await onDeleteInvoice(invId);
    if (ok) {
      onRefresh();
    }
  }

function handleSortField(e) {
  const newField = e.target.value;

  setHistorySort((prev) => ({ 
    ...prev, 
    field: newField 
  }));

  fetchCustomerInvoices({
  page: invoices.pagination.currentPage,
  page_size: invoices.pagination.pageSize,
});

}
function toggleDir() {
  const newDir = historySort.dir === "asc" ? "desc" : "asc";

  setHistorySort((prev) => ({ 
    ...prev, 
    dir: newDir 
  }));

  fetchCustomerInvoices({
    page: invoices?.pagination?.currentPage,
    pageSize: invoices?.pagination?.pageSize,
    sort: { ...historySort, dir: newDir }
  });
}

  const isInvoiceOverdue = (inv) => {
    if (!inv.due_date || inv.paid) return false;

    try {
      const total = parseFloat(inv.total_amount || inv.total || 0) || 0;
      const paidAmount = inv.paid ? total : (parseFloat(inv.paid_amount || 0) || 0);
      const outstanding = Math.max(0, total - paidAmount);

      if (outstanding <= 0) return false;

      const dueStr = inv.due_date.toString().slice(0, 10);
      const dueDate = new Date(dueStr + "T23:59:59");
      const today = new Date();

      const dueDateOnly = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
      const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());

      return dueDateOnly < todayOnly;
    } catch {
      return false;
    }
  };

  return (
    <div className="p-5 md:p-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-lg font-semibold text-gray-900">
            Invoice History
          </div>
          <div className="mt-1 text-sm text-gray-500">
            {page.totalItems === 0
              ? "No invoices recorded yet"
              : `${page.totalItems} invoice${page.totalItems !== 1 ? 's' : ''} total • Page ${page.currentPage} of ${page.totalPages}`}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {page.totalItems > 0 && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-600">Sort by:</span>
                <select
                  className="px-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={historySort.field}
                  onChange={handleSortField}
                >
                  <option value="date">Date</option>
                  <option value="amount">Amount</option>
                  <option value="status">Status</option>
                </select>
                <button
                  className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 transition-colors duration-200"
                  onClick={toggleDir}
                  title={historySort.dir === "asc" ? "Ascending" : "Descending"}
                >
                  {historySort.dir === "asc" ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
                </button>
              </div>

              <div className="px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-medium">
                Total: {fmt(totalPageAmount, "INR")}
              </div>

              <button
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200 flex items-center gap-2 shadow-sm hover:shadow"
                onClick={downloadHistoryExcel}
              >
                <FiDownload className="w-4 h-4" /> Excel
              </button>
            </>
          )}
        </div>
      </div>

      {page.totalItems === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <FiFileText className="w-8 h-8 text-gray-400" />
          </div>
          <div className="text-gray-700 font-medium mb-2">
            No invoices yet
          </div>
          <div className="text-sm text-gray-500">
            This customer doesn't have any invoices yet
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          {/* Mobile Cards View */}
          <div className="md:hidden space-y-4 p-4">
            {(invoices.data || []).map((inv) => {
              const issueDate = inv.date_created ? new Date(inv.date_created).toLocaleDateString() : "—";
              const dueDate = inv.due_date ? new Date(inv.due_date).toLocaleDateString() : "—";
              const total = parseFloat(inv.total_amount || inv.total || 0) || 0;
              const paidAmount = inv.paid ? total : (parseFloat(inv.paid_amount || 0) || 0);
              const outstanding = Math.max(0, total - paidAmount);
              const overdue = isInvoiceOverdue(inv);

              return (
                <div key={inv.id} className="border border-gray-200 rounded-xl p-4 bg-white hover:bg-gray-50/50 transition-colors duration-200">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-gray-900 truncate">
                        {inv.invoice_number || "—"}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        {issueDate} • Due: {dueDate}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-gray-800">{fmt(total, "INR")}</div>
                    </div>
                  </div>

                  {/* Payment Details */}
                  <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                    <div>
                      <div className="text-xs text-gray-500">Paid</div>
                      <div className="font-medium text-green-600">{fmt(paidAmount, "INR")}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Outstanding</div>
                      <div className="font-medium text-red-600">{fmt(outstanding, "INR")}</div>
                    </div>
                  </div>

                  {/* Status */}
                  <div className="mb-4">
                    {overdue ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        Overdue
                      </span>
                    ) : inv.paid ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Paid
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        Pending
                      </span>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className="px-3 py-2 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200 flex items-center justify-center gap-1"
                      onClick={() => onNavigate(`/history?view=split&invoice=${inv.id}`)}
                    >
                      <FiEye className="w-3 h-3" /> View
                    </button>
                    {overdue && (
                      <button
                        className="px-3 py-2 text-xs font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200 flex items-center justify-center gap-1"
                        onClick={() => navigate(`/invoice/${inv.id}/payment`)}
                      >
                        <FiDollarSign className="w-3 h-3" /> Payment
                      </button>
                    )}
                    <button
                      className="px-3 py-2 text-xs font-medium text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition-colors duration-200 flex items-center justify-center gap-1"
                      onClick={() => onExportCSV(inv)}
                    >
                      <FiDownload className="w-3 h-3" /> CSV
                    </button>
                    <button
                      className="px-3 py-2 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors duration-200 flex items-center justify-center gap-1"
                      onClick={() => handleDelete(inv.id)}
                    >
                      <FiTrash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Invoice #</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Due Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Paid</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Outstanding</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200">
                {(invoices.data || []).map((inv) => {
                  const issueDate = inv.date_created ? new Date(inv.date_created).toLocaleDateString() : "—";
                  const dueDate = inv.due_date ? new Date(inv.due_date).toLocaleDateString() : "—";
                  const total = parseFloat(inv.total_amount || inv.total || 0) || 0;
                  const paidAmount = inv.paid ? total : (parseFloat(inv.paid_amount || 0) || 0);
                  const outstanding = Math.max(0, total - paidAmount);
                  const overdue = isInvoiceOverdue(inv);

                  return (
                    <tr key={inv.id} className="hover:bg-gray-50/50 transition-colors duration-150">
                      <td className="px-6 py-4 text-gray-700">{issueDate}</td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{inv.invoice_number || "—"}</div>
                      </td>
                      <td className="px-6 py-4 text-gray-700">{dueDate}</td>
                      <td className="px-6 py-4 font-medium text-gray-900">{fmt(total, "INR")}</td>
                      <td className="px-6 py-4 text-green-600 font-medium">{fmt(paidAmount, "INR")}</td>
                      <td className="px-6 py-4 text-red-600 font-medium">{fmt(outstanding, "INR")}</td>
                      <td className="px-6 py-4">
                        {overdue ? (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            Overdue
                          </span>
                        ) : inv.paid ? (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                            onClick={() => onNavigate(`/history?view=split&invoice=${inv.id}`)}
                            title="View Invoice"
                          >
                            <FiEye className="w-4 h-4" />
                          </button>
                          {overdue && (
                            <button
                              className="p-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                              onClick={() => navigate(`/invoice/${inv.id}/payment`)}
                              title="Record Payment"
                            >
                              <FiDollarSign className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors duration-200"
                            onClick={() => onExportCSV(inv)}
                            title="Download CSV"
                          >
                            <FiDownload className="w-4 h-4" />
                          </button>
                          <button
                            className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
                            onClick={() => handleDelete(inv.id)}
                            title="Delete Invoice"
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {invoices?.pagination?.totalPages > 1 && (
        <div className="mt-6">
          <Pagination
            currentPage={invoices.pagination.currentPage}
            totalPages={invoices.pagination.totalPages}
            onPageChange={onPageChange}
            pageSize={invoices.pagination.pageSize}
            onPageSizeChange={onPageSizeChange}
            totalItems={invoices.pagination.totalItems}
          />
        </div>
      )}
    </div>
  );
}