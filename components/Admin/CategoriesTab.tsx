
import React, { useState } from 'react';
import { Tag, Plus, Trash2, Edit2, X, Save, Loader2, ListOrdered } from 'lucide-react';
import { Category } from '../../types';
import { DataService } from '../../services/dataService';

interface CategoriesTabProps {
    categories: Category[];
    setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
}

export const CategoriesTab: React.FC<CategoriesTabProps> = ({ categories, setCategories }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        order: 0
    });

    const handleOpenModal = (category?: Category) => {
        if (category) {
            setEditingId(category.id);
            setFormData({ name: category.name, order: category.order || 0 });
        } else {
            setEditingId(null);
            setFormData({ name: '', order: categories.length + 1 });
        }
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        const payload = {
            name: formData.name,
            slug: formData.name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, ''),
            order: formData.order
        };

        try {
            if (editingId) {
                await DataService.update('categories', editingId, payload);
                setCategories(categories.map(c => c.id === editingId ? { ...c, ...payload } : c));
            } else {
                const created = await DataService.create('categories', payload);
                if (created) {
                    setCategories([...categories, created as Category]);
                }
            }
            setIsModalOpen(false);
        } catch (error) {
            console.error("Failed to save category", error);
            alert("Failed to save category.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure? Assets tagged with this category will remain, but the filter will be gone.")) return;
        try {
            await DataService.delete('categories', id);
            setCategories(categories.filter(c => c.id !== id));
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-2xl font-bold text-white">Categories</h3>
                    <p className="text-gray-400 text-sm">Manage the taxonomy used for filtering assets across the site.</p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="bg-primary hover:bg-green-500 text-black font-bold px-6 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg shadow-primary/20"
                >
                    <Plus size={18} /> New Category
                </button>
            </div>

            <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-white/5 text-gray-400 text-xs uppercase tracking-wider">
                        <tr>
                            <th className="p-4">Name</th>
                            <th className="p-4">Slug</th>
                            <th className="p-4">Display Order</th>
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {categories.sort((a, b) => (a.order || 0) - (b.order || 0)).map((cat) => (
                            <tr key={cat.id} className="hover:bg-white/5 transition-colors group">
                                <td className="p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-white/5 rounded-lg text-primary">
                                            <Tag size={16} />
                                        </div>
                                        <span className="font-bold text-white">{cat.name}</span>
                                    </div>
                                </td>
                                <td className="p-4 text-gray-400 font-mono text-xs">{cat.slug}</td>
                                <td className="p-4 text-gray-400">{cat.order}</td>
                                <td className="p-4 text-right">
                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => handleOpenModal(cat)} className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white" aria-label="Edit Category"><Edit2 size={16} /></button>
                                        <button onClick={() => handleDelete(cat.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-red-400" aria-label="Delete Category"><Trash2 size={16} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {categories.length === 0 && <div className="p-12 text-center text-gray-500">No custom categories defined.</div>}
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-slide-up">
                        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
                            <h2 className="text-lg font-bold text-white">{editingId ? 'Edit' : 'New'} Category</h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white" aria-label="Close modal"><X size={20} /></button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Category Name</label>
                                <input
                                    required
                                    type="text"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                                    placeholder="e.g. Travel"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2 flex items-center gap-2"><ListOrdered size={12} /> Display Priority</label>
                                <input
                                    type="number"
                                    value={formData.order}
                                    onChange={e => setFormData({ ...formData, order: parseInt(e.target.value) })}
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white focus:border-primary outline-none"
                                />
                                <p className="text-[10px] text-gray-500 mt-1 italic">Lower numbers appear first in the navigation bar.</p>
                            </div>
                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 text-gray-400 font-medium">Cancel</button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="flex-1 bg-primary hover:bg-green-500 text-black font-bold py-3 rounded-xl flex items-center justify-center gap-2"
                                >
                                    {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                                    Save Category
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
