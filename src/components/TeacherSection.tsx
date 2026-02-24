import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  FileSpreadsheet, 
  Trash2, 
  Edit, 
  Download,
  ArrowUpDown,
  X,
  Save,
  Loader2,
  Info
} from 'lucide-react';
import { motion } from 'motion/react';
import { Teacher } from '../types';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';

export default function TeacherSection() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [teacherToDelete, setTeacherToDelete] = useState<Teacher | null>(null);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: keyof Teacher, direction: 'asc' | 'desc' } | null>(null);

  const [formData, setFormData] = useState<Teacher>({
    title: 'Thầy',
    full_name: '',
    phone: '',
    bank_account: '',
    bank_name: '',
    subjects: '',
    rate_per_lesson: 0
  });

  useEffect(() => {
    fetchTeachers();
  }, []);

  const fetchTeachers = async () => {
    try {
      const res = await fetch('/api/teachers');
      const data = await res.json();
      setTeachers(data);
    } catch (err) {
      toast.error('Không thể tải danh sách giáo viên');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingTeacher ? 'PUT' : 'POST';
      const url = editingTeacher ? `/api/teachers/${editingTeacher.id}` : '/api/teachers';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        toast.success(editingTeacher ? 'Cập nhật thành công' : 'Thêm mới thành công');
        setIsModalOpen(false);
        setEditingTeacher(null);
        setFormData({
          title: 'Thầy',
          full_name: '',
          phone: '',
          bank_account: '',
          bank_name: '',
          subjects: '',
          rate_per_lesson: 0
        });
        fetchTeachers();
      }
    } catch (err) {
      toast.error('Có lỗi xảy ra');
    }
  };

  const handleDelete = (teacher: Teacher) => {
    setTeacherToDelete(teacher);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!teacherToDelete?.id) return;
    try {
      const res = await fetch(`/api/teachers/${teacherToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Xóa thành công');
        setIsDeleteModalOpen(false);
        setTeacherToDelete(null);
        fetchTeachers();
      }
    } catch (err) {
      toast.error('Không thể xóa');
    }
  };

  const handleEdit = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setFormData(teacher);
    setIsModalOpen(true);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws) as any[];

      for (const row of data) {
        await fetch('/api/teachers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: row['Danh xưng'] || row['Danh xưng (thầy, cô)'] || 'Thầy',
            full_name: row['Họ tên'] || row['Họ và tên'] || row['Họ và Tên'] || '',
            phone: row['Điện thoại'] || row['Số điện thoại'] || row['SĐT'] || '',
            bank_account: row['Số tài khoản'] || row['Tài khoản ngân hàng'] || row['Số TK'] || '',
            bank_name: row['Ngân hàng'] || row['Tên ngân hàng'] || '',
            subjects: row['Môn dạy'] || row['Môn học'] || '',
            rate_per_lesson: Number(row['Thù lao/tiết']) || Number(row['Thù lao']) || Number(row['Đơn giá']) || 0
          })
        });
      }
      toast.success('Nhập dữ liệu thành công');
      fetchTeachers();
    };
    reader.readAsBinaryString(file);
  };

  const handleSort = (key: keyof Teacher) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedTeachers = [...teachers].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    const valA = a[key] ?? '';
    const valB = b[key] ?? '';
    if (valA < valB) return direction === 'asc' ? -1 : 1;
    if (valA > valB) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const filteredTeachers = sortedTeachers.filter(t => 
    t.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.phone.includes(searchQuery) ||
    t.subjects.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Tìm kiếm giáo viên, môn dạy..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group">
            <button className="p-2 text-slate-400 hover:text-brand-600 transition-colors">
              <Info size={20} />
            </button>
            <div className="absolute top-full right-0 mt-2 w-64 p-4 bg-slate-900 text-white text-[11px] rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl">
              <p className="font-bold mb-2 border-b border-white/10 pb-1 uppercase tracking-wider">Cấu trúc file Excel:</p>
              <ul className="space-y-1 list-disc pl-3 opacity-80">
                <li>Danh xưng (Thầy/Cô)</li>
                <li>Họ tên</li>
                <li>Điện thoại</li>
                <li>Số tài khoản</li>
                <li>Ngân hàng</li>
                <li>Môn dạy</li>
                <li>Thù lao/tiết (Số)</li>
              </ul>
            </div>
          </div>
          <label className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-all">
            <FileSpreadsheet size={18} className="text-emerald-600" />
            Nhập Excel
            <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImport} />
          </label>
          <button 
            onClick={() => {
              setEditingTeacher(null);
              setFormData({
                title: 'Thầy',
                full_name: '',
                phone: '',
                bank_account: '',
                bank_name: '',
                subjects: '',
                rate_per_lesson: 0
              });
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 shadow-lg shadow-brand-600/20 transition-all"
          >
            <Plus size={18} />
            Thêm giáo viên
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider w-24">Danh xưng</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <button onClick={() => handleSort('full_name')} className="flex items-center gap-1 hover:text-slate-900">
                  Họ tên <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Môn dạy</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Điện thoại</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ngân hàng</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Số tài khoản</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <button onClick={() => handleSort('rate_per_lesson')} className="flex items-center gap-1 hover:text-slate-900">
                  Thù lao <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-20 text-center">
                  <Loader2 className="animate-spin mx-auto text-brand-500" size={32} />
                </td>
              </tr>
            ) : filteredTeachers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-20 text-center text-slate-400">
                  Không tìm thấy giáo viên nào
                </td>
              </tr>
            ) : (
              filteredTeachers.map((teacher) => (
                <tr key={teacher.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-4 py-4 text-sm font-medium text-slate-600">{teacher.title || '-'}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-xs uppercase">
                        {teacher.full_name ? teacher.full_name.charAt(0) : '-'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{teacher.full_name || '-'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                      {teacher.subjects || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-600">{teacher.phone || '-'}</td>
                  <td className="px-4 py-4 text-sm text-slate-600">{teacher.bank_name || '-'}</td>
                  <td className="px-4 py-4 text-sm text-slate-600">{teacher.bank_account || '-'}</td>
                  <td className="px-4 py-4 text-sm font-bold text-brand-600">
                    {teacher.rate_per_lesson.toLocaleString()}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEdit(teacher)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-all"
                      >
                        <Edit size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(teacher)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
          >
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-900">
                {editingTeacher ? 'Sửa thông tin giáo viên' : 'Thêm giáo viên mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Danh xưng</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                  >
                    <option value="Thầy">Thầy</option>
                    <option value="Cô">Cô</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Họ tên</label>
                  <input 
                    required
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.full_name}
                    onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Điện thoại</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Thù lao/tiết (VNĐ)</label>
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.rate_per_lesson}
                    onChange={(e) => setFormData({...formData, rate_per_lesson: Number(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Số tài khoản</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.bank_account}
                    onChange={(e) => setFormData({...formData, bank_account: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Ngân hàng</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.bank_name}
                    onChange={(e) => setFormData({...formData, bank_name: e.target.value})}
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Môn dạy</label>
                  <input 
                    type="text" 
                    placeholder="VD: Toán, Lý, Hóa..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.subjects}
                    onChange={(e) => setFormData({...formData, subjects: e.target.value})}
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-all"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  className="flex items-center gap-2 px-8 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-bold hover:bg-brand-700 shadow-lg shadow-brand-600/20 transition-all"
                >
                  <Save size={18} />
                  Lưu thông tin
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Xác nhận xóa</h3>
              <p className="text-slate-500 text-sm mb-8">
                Bạn có chắc chắn muốn xóa giáo viên <span className="font-bold text-slate-900">{teacherToDelete?.title} {teacherToDelete?.full_name}</span>? 
                Hành động này không thể hoàn tác.
              </p>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all"
                >
                  Hủy bỏ
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 px-6 py-3 rounded-xl text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-600/20 transition-all"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
