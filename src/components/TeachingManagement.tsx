import React, { useState, useEffect } from 'react';
import { 
  Users, 
  BookOpen, 
  School, 
  Plus, 
  Search, 
  FileSpreadsheet, 
  Filter,
  MoreVertical,
  Trash2,
  Edit,
  Download,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'react-hot-toast';
import TeacherSection from './TeacherSection';
import SubjectSection from './SubjectSection';
import ClassSection from './ClassSection';

const tabs = [
  { id: 'teachers', label: 'Giáo viên', icon: Users },
  { id: 'subjects', label: 'Môn học', icon: BookOpen },
  { id: 'classes', label: 'Lớp học', icon: School },
];

export default function TeachingManagement() {
  const [activeSubTab, setActiveSubTab] = useState('teachers');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Quản lý giảng dạy</h1>
          <p className="text-slate-500 text-sm">Quản lý danh sách giáo viên, môn học và các lớp đào tạo.</p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex p-1 bg-slate-200/50 rounded-2xl w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
              activeSubTab === tab.id 
                ? "bg-white text-brand-600 shadow-sm" 
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden min-h-[600px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSubTab}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="p-6"
          >
            {activeSubTab === 'teachers' && <TeacherSection />}
            {activeSubTab === 'subjects' && <SubjectSection />}
            {activeSubTab === 'classes' && <ClassSection />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
