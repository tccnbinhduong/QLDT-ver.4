import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  CalendarRange, 
  UserMinus, 
  CreditCard, 
  TrendingUp, 
  BarChart3, 
  GraduationCap, 
  Users, 
  FolderOpen, 
  Settings,
  Menu,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import TeachingManagement from './components/TeachingManagement';
import ScheduleManagement from './components/ScheduleManagement';
import TeachingProgress from './components/TeachingProgress';
import { Toaster } from 'react-hot-toast';

const navItems = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'schedule', label: 'Quản lý lịch và thi', icon: CalendarRange },
  { id: 'leave', label: 'Quản lý ngày nghỉ', icon: UserMinus },
  { id: 'payment', label: 'Thanh toán giảng dạy', icon: CreditCard },
  { id: 'progress', label: 'Tiến độ giảng dạy', icon: TrendingUp },
  { id: 'stats', label: 'Thống kê', icon: BarChart3 },
  { id: 'teaching', label: 'Quản lý giảng dạy', icon: GraduationCap },
  { id: 'students', label: 'Quản lý HSSV', icon: Users },
  { id: 'profiles', label: 'Hồ sơ', icon: FolderOpen },
  { id: 'system', label: 'Hệ thống', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('teaching');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Toaster position="top-right" />
      
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 80 }}
        className="bg-slate-900 text-slate-300 flex flex-col shadow-xl z-20"
      >
        <div className="p-6 flex items-center justify-between">
          {isSidebarOpen && (
            <motion.span 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-bold text-xl text-white tracking-tight"
            >
              EDU<span className="text-brand-500">MAN</span>
            </motion.span>
          )}
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
          >
            {isSidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1 overflow-y-auto py-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative",
                activeTab === item.id 
                  ? "bg-brand-600 text-white shadow-lg shadow-brand-600/20" 
                  : "hover:bg-slate-800 hover:text-white"
              )}
            >
              <item.icon size={20} className={cn(
                "shrink-0",
                activeTab === item.id ? "text-white" : "text-slate-400 group-hover:text-white"
              )} />
              {isSidebarOpen && (
                <motion.span
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="font-medium text-sm whitespace-nowrap"
                >
                  {item.label}
                </motion.span>
              )}
              {activeTab === item.id && isSidebarOpen && (
                <motion.div 
                  layoutId="active-pill"
                  className="absolute right-2 w-1.5 h-1.5 rounded-full bg-white"
                />
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className={cn(
            "flex items-center gap-3 p-2 rounded-xl bg-slate-800/50",
            !isSidebarOpen && "justify-center"
          )}>
            <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center text-white font-bold text-xs">
              AD
            </div>
            {isSidebarOpen && (
              <div className="flex flex-col overflow-hidden">
                <span className="text-xs font-bold text-white truncate">Admin User</span>
                <span className="text-[10px] text-slate-500 truncate">admin@edu.vn</span>
              </div>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              {activeTab === 'teaching' ? (
                <TeachingManagement />
              ) : activeTab === 'schedule' ? (
                <ScheduleManagement />
              ) : activeTab === 'progress' ? (
                <TeachingProgress />
              ) : (
                <div className="flex flex-col items-center justify-center h-[60vh] text-slate-400">
                  <div className="p-6 rounded-full bg-slate-100 mb-4">
                    {React.createElement(navItems.find(i => i.id === activeTab)?.icon || LayoutDashboard, { size: 48 })}
                  </div>
                  <h2 className="text-xl font-semibold text-slate-900 mb-2">Đang phát triển</h2>
                  <p className="text-sm">Trang {navItems.find(i => i.id === activeTab)?.label} sẽ sớm được ra mắt.</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
