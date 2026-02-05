import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '../config'; // Make sure you have this config

export const usePagination = (endpoint, initialParams = {}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    pageSize: 10
  });
  const [filters, setFilters] = useState(initialParams);

  const fetchData = useCallback(async (page = pagination.currentPage, pageSize = pagination.pageSize) => {
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('access_token') || localStorage.getItem('token');
      const response = await axios.get(`${API_URL}${endpoint}`, {
        params: {
          page,
          page_size: pageSize,
          ...filters
        },
        headers: token ? {
          'Authorization': `Bearer ${token}`
        } : {}
      });
      
      // Handle both paginated and non-paginated responses
      if (response.data.results !== undefined) {
        // Paginated response
        setData(response.data.results);
        setPagination({
          currentPage: response.data.current_page || page,
          totalPages: response.data.total_pages || Math.ceil(response.data.count / pageSize),
          totalItems: response.data.count || 0,
          pageSize
        });
      } else {
        // Non-paginated response (fallback)
        setData(Array.isArray(response.data) ? response.data : [response.data]);
        setPagination({
          currentPage: 1,
          totalPages: 1,
          totalItems: Array.isArray(response.data) ? response.data.length : 1,
          pageSize
        });
      }
    } catch (err) {
      setError(err.response?.data || err.message || 'Error fetching data');
      console.error('Error fetching paginated data:', err);
    } finally {
      setLoading(false);
    }
  }, [endpoint, filters, pagination.currentPage, pagination.pageSize]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

const handlePageChange = (newPage) => {
  setPagination(prev => ({ ...prev, currentPage: newPage }));
  fetchData(newPage, pagination.pageSize);
};

const handlePageSizeChange = (newPageSize) => {
  setPagination(prev => ({
    ...prev,
    pageSize: newPageSize,
    currentPage: 1
  }));

  fetchData(1, newPageSize);
};



  const updateFilters = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const refresh = () => {
    fetchData();
  };

  return {
    data,
    loading,
    error,
    pagination,
    handlePageChange,
    handlePageSizeChange,
    updateFilters,
    refresh,
    setData, // For manual updates
    setPagination, // For manual pagination control
  };
};

// Hook specifically for customer invoices
export const useCustomerInvoicesPagination = (customerId) => {
  const endpoint = customerId ? `/invoices/?customer=${customerId}` : '/invoices/';
  return usePagination(endpoint);
};