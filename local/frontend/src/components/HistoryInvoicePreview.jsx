// src/components/HistoryInvoicePreview.jsx
import React, { useState, useMemo, useRef } from "react";
import {
  FiDownload, FiPrinter, FiRefreshCw, FiEdit, FiTrash2,
  FiDollarSign, FiX, FiExternalLink, FiChevronLeft, FiChevronRight,
  FiFileText, FiCheckCircle, FiClock
} from "react-icons/fi";

import jsPDF from "jspdf";
import html2canvas from "html2canvas";

import DefaultTemplate from "../components/invoices/templates/DefaultTemplate";
import ModernTemplate from "../components/invoices/templates/ModernTemplate";
import ClassicTemplate from "../components/invoices/templates/ClassicTemplate";
import MinimalTemplate from "../components/invoices/templates/MinimalTemplate";
import ElegantTemplate from "../components/invoices/templates/ElegantTemplate";
import BoldTemplate from "../components/invoices/templates/BoldTemplate";

import { fmt, rupeesInWords } from "../lib/helpers";
import { createRoot } from "react-dom/client";

// ==============================================
// ADAPTIVE PAGINATION SYSTEM - SELF-ADJUSTING
// ==============================================

const ADAPTIVE_CONFIG = {
  // Page measurements (in pixels for A4 @ 96 DPI)
  PAGE_TOTAL_HEIGHT: 1120,
  PAGE_TOTAL_WIDTH: 794,
  
  // Safe area configuration (percentage of page)
  CONTENT_SAFE_AREA: 0.94,    // 94% of page is usable
  TOP_MARGIN_RATIO: 0.09,     // 9% top margin
  BOTTOM_MARGIN_RATIO: 0.08,  // 8% bottom margin (for footer/page numbers)
  SIDE_MARGIN_RATIO: 0.05,    // 5% side margins
  
  // Auto-calculated values (will be set dynamically)
  PAGE_HEIGHT: 0,
  PAGE_WIDTH: 0,
  BOTTOM_SAFE_MARGIN: 0,
  TOP_SAFE_MARGIN: 0,
  
  // Item height configuration
  ITEM_HEIGHT_FACTORS: {
    base: 42,
    basePadding: 8,
    nameLineHeight: 14,
    descLineHeight: 12.5,
    charsPerLine: {
      name: 28,      // Item names: 28 chars per line
      desc: 65,      // Descriptions: 65 chars per line  
      notes: 75,     // Notes/Terms: 75 chars per line
    }
  },
  
  // Page type configurations
  PAGE_TYPES: {
    first: {
      elements: ['logo', 'companyHeader', 'invoiceDetails', 'addresses', 'billShip', 'tableHeader'],
      baseHeight: 580,
      heightVariance: 0.15  // Can adjust ±15%
    },
    middle: {
      elements: ['tableHeader', 'continuedNote'],
      baseHeight: 95,
      heightVariance: 0.1   // Can adjust ±10%
    },
    last: {
      elements: ['tableHeader', 'totals', 'notes', 'terms', 'signature'],
      baseHeight: 240,
      heightVariance: 0.25  // Can adjust ±25% based on notes/terms
    },
    totalsOnly: {
      elements: ['totals', 'notes', 'terms', 'signature'],
      baseHeight: 320,
      heightVariance: 0.3   // Can adjust ±30%
    }
  },
  
  // Adaptive thresholds
  THRESHOLDS: {
    minComfortMargin: 0.3,      // 30% of bottom margin = minimum comfort
    idealComfortMargin: 0.6,    // 60% of bottom margin = ideal comfort
    redistributeThreshold: 0.7,  // If page has <70% of ideal items, try to redistribute
    maxPageUtilization: 0.95,   // Don't use more than 95% of page
    minPageUtilization: 0.65    // Try to use at least 65% of page
  }
};

// Initialize the adaptive system
function initAdaptivePagination() {
  // Calculate actual usable height
  ADAPTIVE_CONFIG.PAGE_HEIGHT = Math.floor(
    ADAPTIVE_CONFIG.PAGE_TOTAL_HEIGHT * ADAPTIVE_CONFIG.CONTENT_SAFE_AREA
  );
  
  // Calculate margins
  ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN = Math.floor(
    ADAPTIVE_CONFIG.PAGE_TOTAL_HEIGHT * ADAPTIVE_CONFIG.BOTTOM_MARGIN_RATIO
  );
  
  ADAPTIVE_CONFIG.TOP_SAFE_MARGIN = Math.floor(
    ADAPTIVE_CONFIG.PAGE_TOTAL_HEIGHT * ADAPTIVE_CONFIG.TOP_MARGIN_RATIO
  );
  
  ADAPTIVE_CONFIG.PAGE_WIDTH = Math.floor(
    ADAPTIVE_CONFIG.PAGE_TOTAL_WIDTH * (1 - (2 * ADAPTIVE_CONFIG.SIDE_MARGIN_RATIO))
  );
  
  console.log('🎯 ADAPTIVE PAGINATION INITIALIZED:');
  console.log('├─ Total Page Height:', ADAPTIVE_CONFIG.PAGE_TOTAL_HEIGHT, 'px');
  console.log('├─ Usable Height:', ADAPTIVE_CONFIG.PAGE_HEIGHT, 'px');
  console.log('├─ Bottom Safe Margin:', ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN, 'px');
  console.log('├─ Top Safe Margin:', ADAPTIVE_CONFIG.TOP_SAFE_MARGIN, 'px');
  console.log('├─ Usable Width:', ADAPTIVE_CONFIG.PAGE_WIDTH, 'px');
  console.log('└─ Safe Area:', Math.floor(ADAPTIVE_CONFIG.CONTENT_SAFE_AREA * 100) + '%');
}

export default function HistoryInvoicePreview({
  invoice,
  customer,
  profile,
  onClose,
  onEdit,
  onRecordPayment,
  onDelete,
  onDownloadCSV,
  onNextInvoice,
  onPrevInvoice,
  hasNext = false,
  hasPrev = false,
  isSplitView = false
}) {
  const [selectedTemplate, setSelectedTemplate] = useState("default");
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const previewContainerRef = useRef(null);

  /* -------------------------------------------------------
     FORMAT TEMPLATE DATA
  ---------------------------------------------------------*/
  const templateData = useMemo(() => {
    if (!invoice) return null;

    const items = (invoice.items || []).map((item, index) => ({
      id: item.id || item.item_id || `item-${index}`,
      hsn: item.hsn || "",
      name: item.name || "Item",
      desc: item.description || item.desc || "",
      qty: Number(item.quantity || item.qty || 0),
      price: Number(item.price || 0),
      gstPct: Number(item.gst_pct || item.gstPct || invoice.gst_rate || 18),
      cgstPct: Number(item.cgst_pct || item.cgstPct || (invoice.gst_rate || 18) / 2),
      sgstPct: Number(item.sgst_pct || item.sgstPct || (invoice.gst_rate || 18) / 2),
      igstPct: Number(item.igst_pct || item.igstPct || 0),
      utgstPct: 0,
    }));

    const itemsSubtotal = items.reduce((sum, item) => {
      return sum + (item.qty * item.price);
    }, 0);

    // Calculate tax for EACH item
    const perLineTax = items.map(item => {
      const base = item.qty * item.price;
      const cgst = base * (item.cgstPct / 100);
      const sgst = base * (item.sgstPct / 100);
      const igst = base * (item.igstPct / 100);
      const gstTotal = cgst + sgst + igst;

      return {
        id: item.id,
        base,
        cgst,
        sgst,
        igst,
        utgst: 0,
        gstTotal,
        gstPct: item.gstPct,
        cgstPct: item.cgstPct,
        sgstPct: item.sgstPct,
        igstPct: item.igstPct
      };
    });

    const discount = Number(invoice.discount_amount || 0);
    const shipping = Number(invoice.shipping_amount || 0);
    const taxTotal = perLineTax.reduce((sum, tax) => sum + tax.gstTotal, 0);
    const total = itemsSubtotal - discount + taxTotal + shipping;

    const hasCGST = perLineTax.some(tax => tax.cgst > 0);
    const hasSGST = perLineTax.some(tax => tax.sgst > 0);
    const hasIGST = perLineTax.some(tax => tax.igst > 0);

    const taxTypes = {
      GST: false,
      CGST: hasCGST,
      SGST: hasSGST,
      IGST: hasIGST,
      UTGST: false
    };

    const totalAmountInWords = rupeesInWords(total);
    const paidAmount = Number(invoice.paid_amount || 0);
    const outstandingAmount = Number(invoice.outstanding_amount || 0);
    const dueDate = invoice.due_date ? new Date(invoice.due_date) : null;
    const today = new Date();

    let status = "pending";
    let overdueDays = 0;
    let isOverdue = false;

    if (paidAmount >= total) {
      status = "paid";
    } else if (outstandingAmount > 0) {
      if (dueDate && dueDate < today) {
        status = "overdue";
        overdueDays = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
        isOverdue = true;
      } else {
        status = "pending";
      }
    }

    const cgstTotal = perLineTax.reduce((sum, tax) => sum + tax.cgst, 0);
    const sgstTotal = perLineTax.reduce((sum, tax) => sum + tax.sgst, 0);
    const igstTotal = perLineTax.reduce((sum, tax) => sum + tax.igst, 0);

    return {
      number: invoice.invoice_number || `INV-${invoice.id}`,
      date: invoice.date_created ? invoice.date_created.split('T')[0] : new Date().toISOString().slice(0, 10),
      due: invoice.due_date ? invoice.due_date.split('T')[0] : new Date().toISOString().slice(0, 10),
      currency: "INR",
      to: {
        name: customer?.personName || customer?.name || "",
        email: customer?.email || "",
        phone: customer?.phone || "",
        address: customer?.address || "",
        state: customer?.state || "",
        gstin: customer?.gstin || "",
        placeOfSupply: customer?.placeOfSupply || "",
      },
      toCompany: customer?.companyName || "",
      placeOfSupply: customer?.placeOfSupply || "",
      items: items,
      discountPct: 0,
      discountMode: "AMOUNT",
      discountAmountManual: Number(invoice.discount_amount || 0),
      shipping: Number(invoice.shipping_amount || 0),
      notes: invoice.notes || "",
      terms: invoice.terms || "",
      taxTypes: taxTypes,
      taxGroupId: invoice.tax_group || "",
      shipTo: {
        useSeparate: false,
        name: "",
        phone: "",
        email: "",
        address: "",
        state: "",
        gstin: "",
      },
      subtotal: itemsSubtotal,
      perLineTax: perLineTax,
      total: total,
      totalAmountInWords: totalAmountInWords,
      paidAmount: paidAmount,
      outstandingAmount: outstandingAmount,
      status: status,
      overdueDays: overdueDays,
      isOverdue: isOverdue,
      gstBreakdown: {
        cgstTotal,
        sgstTotal,
        igstTotal,
        totalTax: taxTotal,
      }
    };
  }, [invoice, customer]);

  /* -------------------------------------------------------
     TEMPLATE PICKER
  ---------------------------------------------------------*/
  const getTemplateComponent = (name) => {
    switch (name) {
      case "modern": return ModernTemplate;
      case "classic": return ClassicTemplate;
      case "minimal": return MinimalTemplate;
      case "elegant": return ElegantTemplate;
      case "bold": return BoldTemplate;
      default: return DefaultTemplate;
    }
  };

  /* -------------------------------------------------------
     ADAPTIVE PAGINATION FUNCTIONS
  ---------------------------------------------------------*/

  // Calculate text height intelligently
  function calculateTextHeight(text, textType = 'desc') {
    if (!text || text.trim() === '') return 0;
    
    const config = ADAPTIVE_CONFIG.ITEM_HEIGHT_FACTORS;
    const charsPerLine = config.charsPerLine[textType] || config.charsPerLine.desc;
    const lineHeight = textType === 'name' ? config.nameLineHeight : config.descLineHeight;
    
    // Count words for more accurate line calculation
    const words = text.split(' ');
    let lines = 1;
    let currentLineLength = 0;
    
    for (const word of words) {
      const wordLength = word.length;
      if (currentLineLength + wordLength + 1 > charsPerLine) {
        lines++;
        currentLineLength = wordLength;
      } else {
        currentLineLength += wordLength + 1;
      }
    }
    
    return Math.max(lines, 1) * lineHeight;
  }

  // Adaptive item height calculation
  function calculateAdaptiveItemHeight(item, pageType = 'first') {
    const config = ADAPTIVE_CONFIG.ITEM_HEIGHT_FACTORS;
    
    // Calculate name height (with wrapping)
    const nameHeight = calculateTextHeight(item.name, 'name');
    
    // Calculate description height
    const descHeight = calculateTextHeight(item.desc, 'desc');
    
    // Base calculation
    let itemHeight = config.base + config.basePadding;
    
    // Add heights with minimums
    itemHeight += Math.max(nameHeight, 16); // Minimum 16px for name
    itemHeight += descHeight;
    
    // Adjust based on page type (middle pages can be slightly more compact)
    if (pageType === 'middle') {
      itemHeight *= 0.98; // 2% more compact on middle pages
    } else if (pageType === 'last') {
      itemHeight *= 1.02; // 2% more spacing on last page
    }
    
    return Math.ceil(itemHeight);
  }

  // Calculate fixed section height for a page type
  function calculateFixedHeight(pageType) {
    const config = ADAPTIVE_CONFIG.PAGE_TYPES[pageType];
    if (!config) return ADAPTIVE_CONFIG.PAGE_TYPES.first.baseHeight;
    
    return config.baseHeight;
  }

  // Calculate if totals will fit on last page
  function calculateLastPageFit(currentPage, templateData) {
    const config = ADAPTIVE_CONFIG;
    
    // Calculate bottom section height
    const notesHeight = calculateTextHeight(templateData.notes || '', 'notes');
    const termsHeight = calculateTextHeight(templateData.terms || '', 'notes');
    const totalsSectionHeight = notesHeight + termsHeight + 180; // 180px for totals + signature
    
    const projectedHeight = currentPage.usedHeight + totalsSectionHeight;
    const maxAllowedHeight = config.PAGE_HEIGHT - config.BOTTOM_SAFE_MARGIN;
    
    // Calculate comfort metrics
    const remainingSpace = maxAllowedHeight - projectedHeight;
    const comfortRatio = remainingSpace / config.BOTTOM_SAFE_MARGIN;
    
    // Determine fit status
    const fits = projectedHeight <= maxAllowedHeight;
    const fitsComfortably = comfortRatio >= config.THRESHOLDS.minComfortMargin;
    const fitsIdeally = comfortRatio >= config.THRESHOLDS.idealComfortMargin;
    
    return {
      fits,
      fitsComfortably,
      fitsIdeally,
      comfortRatio: Math.max(0, comfortRatio),
      remainingSpace: Math.max(0, remainingSpace),
      projectedHeight,
      maxAllowedHeight,
      totalsSectionHeight
    };
  }

  // Optimize page distribution
  function optimizePageDistribution(pages, templateData) {
    if (pages.length <= 1) return pages;
    
    const optimized = JSON.parse(JSON.stringify(pages)); // Deep clone
    const totalItems = templateData.items.length;
    const itemsPages = optimized.filter(p => !p.isTotalsOnlyPage);
    
    if (itemsPages.length <= 1) return optimized;
    
    // Calculate ideal distribution
    const idealItemsPerPage = Math.ceil(totalItems / itemsPages.length);
    const minItemsThreshold = Math.floor(idealItemsPerPage * ADAPTIVE_CONFIG.THRESHOLDS.redistributeThreshold);
    
    console.log('🔄 OPTIMIZING PAGE DISTRIBUTION:');
    console.log(`├─ Total items: ${totalItems}`);
    console.log(`├─ Item pages: ${itemsPages.length}`);
    console.log(`├─ Ideal items/page: ${idealItemsPerPage}`);
    console.log(`├─ Minimum threshold: ${minItemsThreshold}`);
    
    // Try to redistribute items
    let redistributionMade = false;
    
    for (let i = 0; i < itemsPages.length - 1; i++) {
      const currentPage = itemsPages[i];
      const nextPage = itemsPages[i + 1];
      
      // If current page has too few items and next page has enough to share
      if (currentPage.items.length < minItemsThreshold && 
          nextPage.items.length > idealItemsPerPage) {
        
        const itemsNeeded = minItemsThreshold - currentPage.items.length;
        const itemsAvailable = nextPage.items.length - idealItemsPerPage;
        const itemsToMove = Math.min(itemsNeeded, itemsAvailable, nextPage.items.length - 1);
        
        if (itemsToMove > 0) {
          // Move items
          const movedItems = nextPage.items.splice(0, itemsToMove);
          currentPage.items.push(...movedItems);
          
          // Update startIndex for next page
          nextPage.startIndex += itemsToMove;
          
          // Recalculate heights
          currentPage.usedHeight = calculateFixedHeight(currentPage.pageType || 'middle');
          currentPage.items.forEach(item => {
            currentPage.usedHeight += calculateAdaptiveItemHeight(item, currentPage.pageType || 'middle');
          });
          
          nextPage.usedHeight = calculateFixedHeight(nextPage.pageType || 'middle');
          nextPage.items.forEach(item => {
            nextPage.usedHeight += calculateAdaptiveItemHeight(item, nextPage.pageType || 'middle');
          });
          
          redistributionMade = true;
          console.log(`├─ Moved ${itemsToMove} items from page ${i + 2} to page ${i + 1}`);
        }
      }
    }
    
    if (redistributionMade) {
      console.log('└─ Optimization complete: Better distribution achieved');
    } else {
      console.log('└─ Optimization: Distribution already optimal');
    }
    
    return optimized;
  }

  // Main adaptive pagination function
  function generateAdaptivePDFPages(templateData) {
    if (!templateData || !templateData.items || templateData.items.length === 0) {
      return [{
        items: [],
        startIndex: 0,
        showTotals: true,
        showHeader: true,
        pageType: 'first',
        usedHeight: 0,
        isTotalsOnlyPage: false
      }];
    }
    
    // Initialize adaptive system
    initAdaptivePagination();
    
    const pages = [];
    let currentPage = {
      items: [],
      startIndex: 0,
      pageType: 'first',
      usedHeight: calculateFixedHeight('first'),
      maxHeight: ADAPTIVE_CONFIG.PAGE_HEIGHT - ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN,
      showTotals: false,
      showHeader: true,
      isTotalsOnlyPage: false
    };
    
    console.log('\n📄 ADAPTIVE PAGINATION STARTED:');
    console.log(`├─ Total items: ${templateData.items.length}`);
    console.log(`├─ First page fixed height: ${currentPage.usedHeight}px`);
    console.log(`├─ Max height per page: ${currentPage.maxHeight}px`);
    console.log(`├─ Bottom safe margin: ${ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN}px`);
    
    // Process each item
    for (let i = 0; i < templateData.items.length; i++) {
      const item = templateData.items[i];
      const isFirstItemOnPage = currentPage.items.length === 0;
      const itemHeight = calculateAdaptiveItemHeight(item, currentPage.pageType);
      
      // Calculate if item fits
      const projectedHeight = currentPage.usedHeight + itemHeight;
      const remainingSpace = currentPage.maxHeight - projectedHeight;
      const comfortRatio = remainingSpace / ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN;
      
      // Debug first few items
      if (i < 3) {
        console.log(`├─ Item ${i + 1}: "${item.name.substring(0, 20)}..." = ${itemHeight}px`);
        console.log(`│  Projected: ${projectedHeight}px, Remaining: ${remainingSpace}px, Comfort: ${comfortRatio.toFixed(2)}`);
      }
      
      // DECISION: Should we start a new page?
      const shouldStartNewPage = 
        // Doesn't fit at all
        projectedHeight > currentPage.maxHeight ||
        // Too close to bottom margin (unless it's the first item)
        (comfortRatio < ADAPTIVE_CONFIG.THRESHOLDS.minComfortMargin && !isFirstItemOnPage) ||
        // Page is already well utilized (save space for possible totals)
        (currentPage.usedHeight > (currentPage.maxHeight * 0.85) && !isFirstItemOnPage);
      
      if (shouldStartNewPage && currentPage.items.length > 0) {
        // Save current page
        pages.push({ ...currentPage });
        
        console.log(`├─ 📑 Created ${currentPage.pageType} page with ${currentPage.items.length} items`);
        console.log(`│  Reason: ${projectedHeight > currentPage.maxHeight ? "Doesn't fit" : "Low comfort"}`);
        
        // Determine next page type
        const nextPageType = pages.length === 0 ? 'first' : 'middle';
        
        // Start new page
        currentPage = {
          items: [item],
          startIndex: i,
          pageType: nextPageType,
          usedHeight: calculateFixedHeight(nextPageType) + itemHeight,
          maxHeight: ADAPTIVE_CONFIG.PAGE_HEIGHT - ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN,
          showTotals: false,
          showHeader: nextPageType === 'first',
          isTotalsOnlyPage: false
        };
      } else {
        // Add item to current page
        currentPage.items.push(item);
        currentPage.usedHeight += itemHeight;
      }
    }
    
    // Handle last page
    if (currentPage.items.length > 0) {
      const lastPageFit = calculateLastPageFit(currentPage, templateData);
      
      console.log(`\n📋 LAST PAGE ANALYSIS:`);
      console.log(`├─ Items: ${currentPage.items.length}`);
      console.log(`├─ Current height: ${currentPage.usedHeight}px`);
      console.log(`├─ Totals needed: ${lastPageFit.totalsSectionHeight}px`);
      console.log(`├─ Projected total: ${lastPageFit.projectedHeight}px`);
      console.log(`├─ Max allowed: ${lastPageFit.maxAllowedHeight}px`);
      console.log(`├─ Comfort ratio: ${lastPageFit.comfortRatio.toFixed(2)}`);
      console.log(`├─ Fits: ${lastPageFit.fits ? '✅' : '❌'}`);
      console.log(`├─ Fits comfortably: ${lastPageFit.fitsComfortably ? '✅' : '❌'}`);
      
      if (lastPageFit.fitsComfortably) {
        // Everything fits comfortably
        currentPage.showTotals = true;
        currentPage.pageType = 'last';
        pages.push({ ...currentPage });
        console.log(`└─ ✅ Created final page with items + totals`);
      } else {
        // Split into items page and totals-only page
        currentPage.showTotals = false;
        pages.push({ ...currentPage });
        console.log(`├─ 📑 Created items-only page`);
        
        // Create totals-only page
        pages.push({
          items: [],
          startIndex: templateData.items.length,
          pageType: 'totalsOnly',
          usedHeight: calculateFixedHeight('totalsOnly'),
          maxHeight: ADAPTIVE_CONFIG.PAGE_HEIGHT - ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN,
          showTotals: true,
          showHeader: false,
          isTotalsOnlyPage: true
        });
        console.log(`└─ 📑 Created totals-only page`);
      }
    }
    
    // Optimize distribution
    const optimizedPages = optimizePageDistribution(pages, templateData);
    
    // Print detailed report
    printAdaptiveReport(optimizedPages, templateData);
    
    return optimizedPages;
  }

  // Print adaptive pagination report
  function printAdaptiveReport(pages, templateData) {
    console.log('\n📊 ADAPTIVE PAGINATION REPORT:');
    console.log('='.repeat(50));
    
    let totalItemsShown = 0;
    let totalUsedHeight = 0;
    let itemsPages = 0;
    
    pages.forEach((page, idx) => {
      const pageNum = idx + 1;
      const pageType = page.isTotalsOnlyPage ? 'TOTALS-ONLY' : 
                      page.pageType === 'first' ? 'FIRST' :
                      page.pageType === 'last' ? 'LAST' : 'MIDDLE';
      
      const itemsCount = page.items.length;
      const height = Math.floor(page.usedHeight);
      const utilization = Math.floor((height / ADAPTIVE_CONFIG.PAGE_HEIGHT) * 100);
      
      let contentDesc = '';
      if (page.isTotalsOnlyPage) {
        contentDesc = 'TOTALS, NOTES, TERMS, SIGNATURE';
      } else {
        contentDesc = `${itemsCount} ITEMS`;
        if (page.showTotals) contentDesc += ' + TOTALS';
        totalItemsShown += itemsCount;
        totalUsedHeight += height;
        itemsPages++;
      }
      
      const status = utilization > 90 ? '⚡ FULL' : 
                    utilization > 75 ? '✅ GOOD' : 
                    utilization > 60 ? '⚠️  OK' : '📉 LOW';
      
      console.log(`📄 PAGE ${pageNum} [${pageType}]:`);
      console.log(`   ├─ Content: ${contentDesc}`);
      console.log(`   ├─ Height: ${height}px / ${ADAPTIVE_CONFIG.PAGE_HEIGHT}px`);
      console.log(`   ├─ Utilization: ${utilization}% ${status}`);
      console.log(`   ├─ Start Index: ${page.startIndex}`);
      console.log(`   ├─ Show Header: ${page.showHeader ? '✅' : '❌'}`);
      console.log(`   └─ Show Totals: ${page.showTotals ? '✅' : '❌'}`);
    });
    
    console.log('='.repeat(50));
    
    if (itemsPages > 0) {
      const avgHeight = Math.floor(totalUsedHeight / itemsPages);
      const avgUtilization = Math.floor((avgHeight / ADAPTIVE_CONFIG.PAGE_HEIGHT) * 100);
      const efficiency = Math.floor((totalItemsShown / templateData.items.length) * 100);
      
      console.log(`📈 SUMMARY:`);
      console.log(`├─ Total Items: ${templateData.items.length}`);
      console.log(`├─ Items Displayed: ${totalItemsShown} (${efficiency}% efficiency)`);
      console.log(`├─ Total Pages: ${pages.length}`);
      console.log(`├─ Average Page Height: ${avgHeight}px`);
      console.log(`├─ Average Utilization: ${avgUtilization}%`);
      console.log(`└─ Bottom Margin Protection: ${ADAPTIVE_CONFIG.BOTTOM_SAFE_MARGIN}px active`);
    }
    
    console.log('='.repeat(50));
  }

  /* -------------------------------------------------------
     WEB PREVIEW TEMPLATE (NO PAGINATION)
  ---------------------------------------------------------*/
  const getWebPreviewTemplate = () => {
    if (!templateData) return null;

    const Template = getTemplateComponent(selectedTemplate);

    return (
      <Template
        data={templateData}
        profile={profile}
        subtotal={templateData.subtotal}
        perLineTax={templateData.perLineTax}
        fmt={fmt}
        rupeesInWords={rupeesInWords}
        logo={profile?.logo || null}
        previewOpen={true}
        pageIndex={0}
        totalPages={1}
        showTotals={true}
        startIndex={0}
        showHeader={true}
        paymentInfo={{
          paid_amount: templateData.paidAmount,
          outstanding_amount: templateData.outstandingAmount,
        }}
      />
    );
  };

  /* -------------------------------------------------------
     PDF GENERATION WITH ADAPTIVE PAGINATION
  ---------------------------------------------------------*/
  const handleDownloadPDF = async () => {
    if (!templateData) return;

    setIsGeneratingPDF(true);
    console.log('🚀 STARTING ADAPTIVE PDF GENERATION...');

    try {
      const pdf = new jsPDF({
        unit: "mm",
        format: "a4",
        compress: true,
        orientation: "portrait"
      });
      
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      // Generate adaptive pagination
      const pages = generateAdaptivePDFPages(templateData);
      const totalPages = pages.length;

      console.log(`\n🖨️  RENDERING ${totalPages} PAGES TO PDF...`);

      for (let i = 0; i < totalPages; i++) {
        const page = pages[i];
        const { items, startIndex, showTotals, showHeader, isTotalsOnlyPage } = page;
        
        console.log(`\n📄 RENDERING PAGE ${i + 1}/${totalPages}:`);
        console.log(`├─ Type: ${isTotalsOnlyPage ? 'Totals-Only' : page.pageType}`);
        console.log(`├─ Items: ${items.length}`);
        console.log(`├─ Start Index: ${startIndex}`);
        console.log(`├─ Show Header: ${showHeader}`);
        console.log(`├─ Show Totals: ${showTotals}`);
        
        // Calculate page-specific values
        let pageSubtotal = 0;
        let pageTax = [];
        
        if (isTotalsOnlyPage) {
          // Totals-only page shows grand totals
          pageSubtotal = templateData.subtotal;
          pageTax = templateData.perLineTax;
        } else {
          // Calculate for items on this page
          pageSubtotal = items.reduce((sum, item) => sum + (item.qty * item.price), 0);
          pageTax = templateData.perLineTax.slice(startIndex, startIndex + items.length);
        }
        
        // Create temporary container
        const tempDiv = document.createElement('div');
        tempDiv.style.cssText = 
          `position: fixed;
          top: -10000px;
          left: -10000px;
          width: 210mm;
          min-height: 297mm;
          background: white;
          margin: 0;
          padding: 0;
          box-sizing: border-box;`;
        
        document.body.appendChild(tempDiv);
        
        const Template = getTemplateComponent(selectedTemplate);
        const root = createRoot(tempDiv);
        
        root.render(
          <Template
            data={{ 
              ...templateData, 
              items: items 
            }}
            profile={profile}
            subtotal={isTotalsOnlyPage ? templateData.subtotal : pageSubtotal}
            perLineTax={isTotalsOnlyPage ? templateData.perLineTax : pageTax}
            fmt={fmt}
            rupeesInWords={rupeesInWords}
            logo={profile?.logo}
            previewOpen={false}
            pageIndex={i}
            totalPages={totalPages}
            startIndex={startIndex}
            showTotals={showTotals}
            showHeader={showHeader}
            paymentInfo={{
              paid_amount: templateData.paidAmount,
              outstanding_amount: templateData.outstandingAmount,
            }}
          />
        );

        // Wait for rendering
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Wait for images to load
        const images = tempDiv.getElementsByTagName('img');
        if (images.length > 0) {
          await Promise.all(
            Array.from(images).map(img => {
              if (img.complete) return Promise.resolve();
              return new Promise((resolve) => {
                img.onload = resolve;
                img.onerror = resolve;
                setTimeout(resolve, 1000);
              });
            })
          );
        }

        // Convert to canvas
        const canvas = await html2canvas(tempDiv, {
          scale: 1,
          width: 210 * 3.78,
          height: 297 * 3.78,
          backgroundColor: "#ffffff",
          useCORS: true,
          logging: false,
        });

        // Clean up
        root.unmount();
        document.body.removeChild(tempDiv);

        // Add new page if not first page
        if (i > 0) {
          pdf.addPage();
        }

        // Add image to PDF
        const imgData = canvas.toDataURL("image/jpeg", 1.0);
        pdf.addImage(
          imgData,
          "JPEG",
          0,
          0,
          pageWidth,
          pageHeight,
          undefined,
          'FAST'
        );

        console.log(`└─ ✅ Page ${i + 1} rendered successfully`);
      }

      // Save the PDF
      const safe = (s) => (s || "").toString().replace(/[^a-z0-9-_.]/gi, "_").trim();
      const fileName = `${safe(templateData.number)}_invoice.pdf`;
      pdf.save(fileName);

      console.log('\n🎉 ADAPTIVE PDF GENERATION COMPLETE!');
      console.log(`📁 File saved as: ${fileName}`);

    } catch (error) {
      console.error("❌ Error downloading PDF:", error);
      alert("Failed to generate PDF. Please try again.");
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  /* -------------------------------------------------------
     CSV EXPORT (UNCHANGED)
  ---------------------------------------------------------*/
  const handleExportCSV = () => {
    if (!templateData) return;

    const rows = [
      ["Invoice Number", templateData.number],
      ["Client", templateData.to.name],
      ["Company", templateData.toCompany],
      ["Date", templateData.date],
      ["Due Date", templateData.due],
      [],
      ["Subtotal", fmt(templateData.subtotal, "INR")],
      ["Discount", fmt(templateData.discountAmountManual, "INR")],
      ["Shipping", fmt(templateData.shipping, "INR")],
      ["Tax", fmt(templateData.perLineTax.reduce((sum, tax) => sum + tax.gstTotal, 0), "INR")],
      ["Total", fmt(templateData.total, "INR")],
      ["Paid Amount", fmt(templateData.paidAmount, "INR")],
      ["Outstanding Amount", fmt(templateData.outstandingAmount, "INR")],
      [],
      ["Items:"],
      ["#", "Item", "HSN/SAC", "Quantity", "Price", "Amount", "GST %", "CGST %", "SGST %", "IGST %"],
    ];

    templateData.items.forEach((it, idx) => {
      rows.push([
        idx + 1,
        it.name,
        it.hsn,
        it.qty,
        fmt(it.price, "INR"),
        fmt(it.qty * it.price, "INR"),
        `${it.gstPct}%`,
        `${it.cgstPct}%`,
        `${it.sgstPct}%`,
        `${it.igstPct}%`,
      ]);
    });

    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${templateData.number.replace(/[^a-z0-9]/gi, "_")}_invoice.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  };

  /* -------------------------------------------------------
     STATUS BADGE (UNCHANGED)
  ---------------------------------------------------------*/
  const getStatusBadge = () => {
    if (!templateData) return null;

    switch (templateData?.status) {
      case "paid":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <FiCheckCircle className="w-3 h-3 mr-1" /> Paid
          </span>
        );
      case "overdue":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
            <FiClock className="w-3 h-3 mr-1" /> Overdue by {templateData.overdueDays} days
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
            <FiClock className="w-3 h-3 mr-1" /> Pending
          </span>
        );
    }
  };

  /* -------------------------------------------------------
     TEMPLATE OPTIONS (UNCHANGED)
  ---------------------------------------------------------*/
  const templates = [
    { id: "default", name: "Default" },
    { id: "modern", name: "Modern" },
    { id: "classic", name: "Classic" },
    { id: "minimal", name: "Minimal" },
    { id: "elegant", name: "Elegant" },
    { id: "bold", name: "Bold" },
  ];

  /* -------------------------------------------------------
     RENDER (UNCHANGED)
  ---------------------------------------------------------*/
  if (!invoice || !templateData) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <FiRefreshCw className="w-6 h-6 text-gray-400 animate-spin" />
          </div>
          <div className="text-gray-600">Loading invoice preview...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-full flex flex-col ${fullscreenMode ? 'fixed inset-0 z-50 bg-white' : ''}`}>
      {/* Header with Actions */}
      <div className="bg-white border-b border-gray-200 p-5 flex-shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left side: Invoice info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-2">
              <button
                onClick={onClose}
                className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors duration-200 flex-shrink-0"
                title="Close"
              >
                <FiX className="w-5 h-5" />
              </button>
              <div className="overflow-hidden min-w-0">
                <h2 className="text-lg font-bold text-gray-900 truncate">
                  {templateData.number}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm text-gray-600 truncate">{templateData.to.name}</span>
                  {getStatusBadge()}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Navigation buttons */}
              {isSplitView && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={onPrevInvoice}
                    disabled={!hasPrev}
                    className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Previous Invoice"
                  >
                    <FiChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={onNextInvoice}
                    disabled={!hasNext}
                    className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Next Invoice"
                  >
                    <FiChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Template Selector */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Template:</span>
                <select
                  className="text-xs px-2 py-1 border border-gray-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-[100px]"
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                >
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fullscreen toggle */}
              <button
                onClick={() => setFullscreenMode(!fullscreenMode)}
                className="text-xs px-2 py-1 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded flex-shrink-0 whitespace-nowrap"
                title={fullscreenMode ? "Exit Fullscreen" : "Enter Fullscreen"}
              >
                <FiExternalLink className="w-3 h-3 inline mr-1" />
                {fullscreenMode ? "Exit" : "Fullscreen"}
              </button>
            </div>
          </div>

          {/* Right side: Action buttons */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              onClick={onEdit}
              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200 flex items-center gap-1 whitespace-nowrap"
              title="Edit Invoice"
            >
              <FiEdit className="w-3 h-3" /> Edit
            </button>

            {(templateData.outstandingAmount > 0 || templateData.status !== 'paid') && (
              <button
                onClick={onRecordPayment}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors duration-200 flex items-center gap-1 whitespace-nowrap ${
                  templateData.outstandingAmount > 0
                    ? 'text-green-600 bg-green-50 hover:bg-green-100'
                    : 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                }`}
                title={templateData.outstandingAmount > 0 ? "Record Payment" : "Add Partial Payment"}
              >
                <FiDollarSign className="w-3 h-3" />
                {templateData.outstandingAmount > 0 ? 'Payment' : 'Add Payment'}
              </button>
            )}

            <button
              onClick={handleDownloadPDF}
              disabled={isGeneratingPDF}
              className="px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200 flex items-center gap-1 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              title="Save as PDF"
            >
              {isGeneratingPDF ? (
                <FiRefreshCw className="w-3 h-3 animate-spin mr-1" />
              ) : (
                <FiDownload className="w-3 h-3 mr-1" />
              )}
              {isGeneratingPDF ? 'Generating...' : 'Save PDF'}
            </button>

            <button
              onClick={handleExportCSV}
              className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors duration-200 flex items-center gap-1 whitespace-nowrap"
              title="Download CSV"
            >
              <FiFileText className="w-3 h-3 mr-1" /> CSV
            </button>

            <button
              onClick={onDelete}
              className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors duration-200 flex items-center gap-1 whitespace-nowrap"
              title="Delete Invoice"
            >
              <FiTrash2 className="w-3 h-3 mr-1" /> Delete
            </button>
          </div>
        </div>

        {/* Payment Status Summary */}
        <div className="mt-3 pt-3 border-t border-gray-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm text-gray-600">
              <span className="font-medium">Created:</span> {templateData.date} •
              <span className="font-medium ml-2">Due:</span> {templateData.due}
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <span className="text-gray-600">Paid: </span>
                <span className="font-medium text-green-600">{fmt(templateData.paidAmount, "INR")}</span>
              </div>
              <div className="text-sm">
                <span className="text-gray-600">Due: </span>
                <span className={`font-medium ${templateData.isOverdue ? 'text-red-600' : 'text-amber-600'}`}>
                  {fmt(templateData.outstandingAmount, "INR")}
                </span>
              </div>
              <div className="text-lg font-bold text-gray-900">
                Total: {fmt(templateData.total, "INR")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Web Preview Container */}
      <div 
        ref={previewContainerRef}
        className="flex-1 overflow-auto bg-gray-50 p-5 min-h-0"
       >
        <div
          className={`mx-auto bg-white shadow-lg rounded-lg overflow-hidden border border-gray-300
             ${
            fullscreenMode ? 'w-full h-full' : 'w-full max-w-[230mm] min-h-[287mm]'
          }`}
          style={{
            transform: 'scale(1)',
            transformOrigin: 'center'
          }}
        >
          {/* Web Preview Template */}
          <div
            data-template={selectedTemplate}
            className="w-full h-full"
           >
            {getWebPreviewTemplate()}
          </div>
        </div>
      </div>
    </div>
  );
}