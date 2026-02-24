import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  FileSpreadsheet, 
  Trash2, 
  X, 
  Save, 
  Loader2,
  Filter,
  Building2,
  Users,
  Edit,
  Info
} from 'lucide-react';
import { ClassInfo, DEPARTMENTS, SYSTEMS, CAMPUSES, SHIFTS } from '../types';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';

export default function ClassSection() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [classToDelete, setClassToDelete] = useState<ClassInfo | null>(null);
  const [editingClass, setEditingClass] = useState<ClassInfo | null>(null);

  const [formData, setFormData] = useState<ClassInfo>({
    name: '',
    department: DEPARTMENTS[0],
    quantity: 0,
    academic_year: '2023-2024',
    system: SYSTEMS[0],
    campus: CAMPUSES[0],
    shift: SHIFTS[0]
  });

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    try {
      const res = await fetch('/api/classes');
      const data = await res.json();
      setClasses(data);
    } catch (err) {
      toast.error('Không thể tải danh sách lớp');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingClass ? 'PUT' : 'POST';
      const url = editingClass ? `/api/classes/${editingClass.id}` : '/api/classes';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        toast.success(editingClass ? 'Cập nhật lớp học thành công' : 'Thêm lớp học thành công');
        setIsModalOpen(false);
        setEditingClass(null);
        setFormData({
          name: '',
          department: DEPARTMENTS[0],
          quantity: 0,
          academic_year: '2023-2024',
          system: SYSTEMS[0],
          campus: CAMPUSES[0],
          shift: SHIFTS[0]
        });
        fetchClasses();
      }
    } catch (err) {
      toast.error('Có lỗi xảy ra');
    }
  };

  const handleDelete = (cls: ClassInfo) => {
    setClassToDelete(cls);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!classToDelete?.id) return;
    try {
      const res = await fetch(`/api/classes/${classToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Xóa thành công');
        setIsDeleteModalOpen(false);
        setClassToDelete(null);
        fetchClasses();
      }
    } catch (err) {
      toast.error('Không thể xóa');
    }
  };

  const handleEdit = (cls: ClassInfo) => {
    setEditingClass(cls);
    setFormData(cls);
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
        await fetch('/api/classes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: row['Tên lớp'] || '',
            department: row['Ngành'] || DEPARTMENTS[0],
            quantity: Number(row['Số lượng']) || Number(row['Số lượng HSSV']) || 0,
            academic_year: row['Niên khóa'] || '2023-2024',
            system: row['Hệ'] || row['Hệ đào tạo'] || SYSTEMS[0],
            campus: String(row['Cơ sở']) || CAMPUSES[0],
            shift: row['Buổi'] || row['Buổi học'] || SHIFTS[0]
          })
        });
      }
      toast.success('Nhập dữ liệu thành công');
      fetchClasses();
    };
    reader.readAsBinaryString(file);
  };

  const filteredClasses = classes.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.department.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Tìm kiếm tên lớp, ngành..."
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
                <li>Tên lớp</li>
                <li>Ngành</li>
                <li>Số lượng (Số)</li>
                <li>Niên khóa</li>
                <li>Hệ (4 môn/8 môn/TN THPT)</li>
                <li>Cơ sở (1/2)</li>
                <li>Buổi (Ban ngày/Tối)</li>
              </ul>
            </div>
          </div>
          <label className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-all">
            <FileSpreadsheet size={18} className="text-emerald-600" />
            Nhập file
            <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImport} />
          </label>
          <button 
            onClick={() => {
              setEditingClass(null);
              setFormData({
                name: '',
                department: DEPARTMENTS[0],
                quantity: 0,
                academic_year: '2023-2024',
                system: SYSTEMS[0],
                campus: CAMPUSES[0],
                shift: SHIFTS[0]
              });
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 shadow-lg shadow-brand-600/20 transition-all"
          >
            <Plus size={18} />
            Thêm lớp học
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tên lớp</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Ngành</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Số lượng</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Niên khóa</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Hệ đào tạo</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Cơ sở / Buổi</th>
              <th className="px-4 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-20 text-center">
                  <Loader2 className="animate-spin mx-auto text-brand-500" size={32} />
                </td>
              </tr>
            ) : filteredClasses.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-20 text-center text-slate-400">
                  Không tìm thấy lớp học nào
                </td>
              </tr>
            ) : (
              filteredClasses.map((cls) => (
                <tr key={cls.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-slate-100 text-brand-600">
                        <Building2 size={18} />
                      </div>
                      <span className="text-sm font-bold text-slate-900">{cls.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-600">{cls.department}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-1 text-slate-700">
                      <Users size={14} className="text-slate-400" />
                      <span className="text-sm font-semibold">{cls.quantity}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-sm font-medium text-slate-600">{cls.academic_year}</td>
                  <td className="px-4 py-4">
                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                      {cls.system}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-600">
                    CS{cls.campus} - {cls.shift}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEdit(cls)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-all"
                      >
                        <Edit size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(cls)}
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
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-900">
                {editingClass ? 'Sửa thông tin lớp học' : 'Thêm lớp học mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Tên lớp</label>
                  <input 
                    required
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Ngành</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.department}
                    onChange={(e) => setFormData({...formData, department: e.target.value})}
                  >
                    {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Số lượng HSSV</label>
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.quantity}
                    onChange={(e) => setFormData({...formData, quantity: Number(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Niên khóa</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.academic_year}
                    onChange={(e) => setFormData({...formData, academic_year: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Hệ đào tạo</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.system}
                    onChange={(e) => setFormData({...formData, system: e.target.value})}
                  >
                    {SYSTEMS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Cơ sở</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.campus}
                    onChange={(e) => setFormData({...formData, campus: e.target.value})}
                  >
                    {CAMPUSES.map(c => <option key={c} value={c}>Cơ sở {c}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">Buổi học</label>
                  <select 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                    value={formData.shift}
                    onChange={(e) => setFormData({...formData, shift: e.target.value})}
                  >
                    {SHIFTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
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
                  Lưu lớp học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Xác nhận xóa</h3>
              <p className="text-slate-500 text-sm mb-8">
                Bạn có chắc chắn muốn xóa lớp học <span className="font-bold text-slate-900">{classToDelete?.name}</span>? 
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
          </div>
        </div>
      )}
    </div>
  );
}
