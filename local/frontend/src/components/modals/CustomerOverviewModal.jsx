// src/components/modals/CustomerOverviewModal.jsx
import React from "react";
import { FiMapPin, FiMail, FiPhone, FiFileText, FiDollarSign, FiEdit } from "react-icons/fi";

export default function CustomerOverviewModal({
  customer = {},
  receivablesMap = {},
  historyStats = { total: 0, paid: 0, outstanding: 0 },
  customerInvoices = [],
  onEdit = () => {},
  fmt = (v) => v,
}) {
  const outstanding = receivablesMap[customer.id] || 0;

  return (
    <div className="p-5 md:p-6">
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column - spans 2 */}
        <div className="lg:col-span-2 space-y-6">
          {/* Address Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                <FiMapPin className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Address Information</h3>
                <p className="text-sm text-gray-500 mt-1">Billing address for invoices</p>
              </div>
            </div>

            {customer.address ? (
              <>
                <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">{customer.address}</p>
                {(customer.state || customer.country) && (
                  <p className="mt-2 text-sm text-gray-600">
                    {customer.state || ""}{customer.state && customer.country ? ", " : ""}{customer.country || ""}
                  </p>
                )}
              </>
            ) : (
              <div className="text-center py-4">
                <div className="text-gray-400 mb-2">No address provided</div>
                <p className="text-sm text-gray-500">Add a billing address for professional invoices</p>
              </div>
            )}
          </div>

          {/* Contact Details Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                <FiFileText className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Contact Details</h3>
                <p className="text-sm text-gray-500 mt-1">Customer contact information</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-gray-500 mb-1">
                    <FiMail className="w-3 h-3" /> Email
                  </div>
                  <div className="text-sm text-gray-800 truncate">{customer.email || "—"}</div>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-gray-500 mb-1">
                    <FiPhone className="w-3 h-3" /> Phone
                  </div>
                  <div className="text-sm text-gray-800">{customer.phone || "—"}</div>
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-medium text-gray-500 mb-1">GSTIN</div>
                  <div className="text-sm text-gray-800">{customer.gstin || "—"}</div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-500 mb-1">Place of Supply</div>
                  <div className="text-sm text-gray-800">
                    {customer.placeOfSupply || customer.state || "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="lg:col-span-1 space-y-6">
          {/* Receivables Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
                <FiDollarSign className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Receivables</h3>
                <p className="text-sm text-gray-500 mt-1">Payment status</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-600">Currency</div>
                <div className="text-sm font-medium text-gray-900">INR</div>
              </div>
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-600">Outstanding</div>
                <div className="text-lg font-bold text-red-600">{fmt(outstanding, "INR")}</div>
              </div>
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-600">Unused Credits</div>
                <div className="text-sm font-medium text-gray-900">₹0.00</div>
              </div>
            </div>
          </div>

          {/* Invoice Summary Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
                <FiFileText className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Invoice Summary</h3>
                <p className="text-sm text-gray-500 mt-1">Current page statistics</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-600">Invoices</div>
                <div className="text-lg font-bold text-gray-900 mt-1">{customerInvoices.length}</div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-600">Paid</div>
                <div className="text-lg font-bold text-green-600 mt-1">{fmt(historyStats.paid, "INR")}</div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs text-gray-600">Outstanding</div>
                <div className="text-lg font-bold text-red-600 mt-1">{fmt(historyStats.outstanding, "INR")}</div>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500">
              * Based on invoices in the current page for this customer
            </p>
          </div>

          {/* Edit Button */}
          <div className="flex justify-end">
            <button
              className="px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200 flex items-center gap-2 shadow-sm hover:shadow"
              onClick={onEdit}
            >
              <FiEdit className="w-4 h-4" /> Edit Customer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}