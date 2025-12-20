import React from 'react';
import { FiChevronLeft, FiChevronRight, FiChevronsLeft, FiChevronsRight } from 'react-icons/fi';

const Pagination = ({ 
  currentPage, 
  totalPages, 
  onPageChange, 
  pageSize,
  onPageSizeChange,
  totalItems,
  pageSizeOptions = [5, 10, 25, 50, 100],
  showPageSize = true,
  showInfo = true
}) => {
  // Generate page numbers to display
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    
    const delta = 2;
    const range = [];
    const rangeWithDots = [];
    let l;

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= currentPage - delta && i <= currentPage + delta)) {
        range.push(i);
      }
    }

    range.forEach((i) => {
      if (l) {
        if (i - l === 2) {
          rangeWithDots.push(l + 1);
        } else if (i - l !== 1) {
          rangeWithDots.push('...');
        }
      }
      rangeWithDots.push(i);
      l = i;
    });

    return rangeWithDots;
  };

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    onPageChange(page);
  };

  const pageNumbers = getPageNumbers();

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 bg-white border-t border-slate-200 sm:px-6">
      {/* Left side - Page size selector */}
      {showPageSize && (
        <div className="flex items-center space-x-2 mb-4 sm:mb-0">
          <span className="text-sm text-slate-700">Show</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(parseInt(e.target.value))}
            className="border border-slate-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <span className="text-sm text-slate-700">entries</span>
        </div>
      )}

      {/* Center - Page info */}
      {showInfo && (
        <div className="text-sm text-slate-700 mb-4 sm:mb-0">
          Showing <span className="font-semibold">{((currentPage - 1) * pageSize) + 1}</span> to{' '}
          <span className="font-semibold">{Math.min(currentPage * pageSize, totalItems)}</span> of{' '}
          <span className="font-semibold">{totalItems}</span> results
        </div>
      )}

      {/* Right side - Page navigation */}
      <nav className="flex items-center space-x-1">
        {/* First page */}
        <button
          onClick={() => handlePageChange(1)}
          disabled={currentPage === 1}
          className={`p-1.5 rounded-md ${currentPage === 1 
            ? 'text-slate-400 cursor-not-allowed bg-slate-100' 
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
          }`}
          title="First page"
        >
          <FiChevronsLeft size={16} />
        </button>

        {/* Previous page */}
        <button
          onClick={() => handlePageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className={`p-1.5 rounded-md ${currentPage === 1 
            ? 'text-slate-400 cursor-not-allowed bg-slate-100' 
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
          }`}
          title="Previous page"
        >
          <FiChevronLeft size={16} />
        </button>

        {/* Page numbers */}
        {pageNumbers.map((page, index) => (
          page === '...' ? (
            <span key={`dots-${index}`} className="px-2.5 py-1 text-slate-500">
              ...
            </span>
          ) : (
            <button
              key={page}
              onClick={() => handlePageChange(page)}
              className={`px-3 py-1 rounded-md text-sm font-medium ${
                currentPage === page
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              {page}
            </button>
          )
        ))}

        {/* Next page */}
        <button
          onClick={() => handlePageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className={`p-1.5 rounded-md ${currentPage === totalPages 
            ? 'text-slate-400 cursor-not-allowed bg-slate-100' 
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
          }`}
          title="Next page"
        >
          <FiChevronRight size={16} />
        </button>

        {/* Last page */}
        <button
          onClick={() => handlePageChange(totalPages)}
          disabled={currentPage === totalPages}
          className={`p-1.5 rounded-md ${currentPage === totalPages 
            ? 'text-slate-400 cursor-not-allowed bg-slate-100' 
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
          }`}
          title="Last page"
        >
          <FiChevronsRight size={16} />
        </button>
      </nav>
    </div>
  );
};

export default Pagination;