// src/components/invoices/TemplateSelector.jsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Simple template data - defined locally
const templates = {
  default: {
    id: 'default',
    name: 'Default',
    description: 'Your original invoice design',
    category: 'professional'
  },
  modern: {
    id: 'modern',
    name: 'Modern Clean',
    description: 'Professional minimalist design',
    category: 'professional'
  },
  classic: {
    id: 'classic',
    name: 'Classic Professional',
    description: 'Traditional business invoice',
    category: 'professional'
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    description: 'Clean and simple design',
    category: 'simple'
  },
  elegant: {
    id: 'elegant',
    name: 'Elegant',
    description: 'Sophisticated design with accents',
    category: 'premium'
  },
  bold: {
    id: 'bold',
    name: 'Bold Modern',
    description: 'Strong colors and modern typography',
    category: 'creative'
  }
};

const templateCategories = [
  { id: 'all', name: 'All Templates' },
  { id: 'professional', name: 'Professional' },
  { id: 'simple', name: 'Simple' },
  { id: 'premium', name: 'Premium' },
  { id: 'creative', name: 'Creative' }
];

const TemplateSelector = ({ currentTemplate, onTemplateSelect, isOpen, onClose }) => {
  const [selectedCategory, setSelectedCategory] = useState('all');

  const filteredTemplates = Object.values(templates).filter(
    template => selectedCategory === 'all' || template.category === selectedCategory
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="border-b border-slate-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Choose Template</h2>
              <p className="text-slate-600 mt-1">Select a design for your invoice</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Category Filters */}
        <div className="border-b border-slate-200 p-4 bg-slate-50">
          <div className="flex flex-wrap gap-2">
            {templateCategories.map(category => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  selectedCategory === category.id
                    ? 'bg-blue-600 text-white shadow-lg'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Grid */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {filteredTemplates.map(template => (
                <motion.div
                  key={template.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className={`relative group cursor-pointer ${
                    currentTemplate === template.id ? 'ring-2 ring-blue-500 ring-offset-2 rounded-lg' : ''
                  }`}
                  onClick={() => {
                    onTemplateSelect(template.id);
                    onClose();
                  }}
                >
                  {/* Template Card */}
                  <div className="bg-white border-2 border-slate-200 rounded-xl overflow-hidden transition-all duration-300 group-hover:shadow-xl group-hover:border-blue-300 h-full">
                    {/* Preview Image */}
                    <div className="aspect-[3/4] bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center relative overflow-hidden">
                      <div className="w-full h-full p-4 flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                          <div className="w-1/2">
                            <div className="h-4 bg-slate-300 rounded mb-2"></div>
                            <div className="h-3 bg-slate-200 rounded w-3/4"></div>
                          </div>
                          <div className="h-6 bg-slate-400 rounded w-1/3"></div>
                        </div>
                        <div className="space-y-2 flex-1">
                          <div className="h-3 bg-slate-300 rounded"></div>
                          <div className="h-3 bg-slate-300 rounded w-5/6"></div>
                          <div className="h-3 bg-slate-300 rounded w-4/6"></div>
                        </div>
                        <div className="h-8 bg-slate-400 rounded mt-4"></div>
                      </div>
                      
                      {/* Overlay */}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          whileHover={{ opacity: 1, scale: 1 }}
                          className="bg-white/90 backdrop-blur-sm rounded-full p-3 shadow-lg"
                        >
                          <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </motion.div>
                      </div>
                    </div>

                    {/* Template Info */}
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-slate-900">{template.name}</h3>
                        {currentTemplate === template.id && (
                          <div className="flex items-center gap-1 text-green-600 text-sm">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                            Selected
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-slate-600">{template.description}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default TemplateSelector;