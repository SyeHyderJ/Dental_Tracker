import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import AppShell from '../components/AppShell';
import { Spinner, ErrorBanner, SuccessBanner, EmptyState, Field, Sheet } from '../components/ui';
import { Plus, Trash2, Edit2, Heart, Stethoscope, Smile, FileText, Calendar } from 'lucide-react';

interface MedicalHistoryItem {
  id: string;
  user_id: string;
  title: string;
  category: 'condition' | 'surgery' | 'dental' | 'other';
  onset_date?: string | null;
  notes?: string | null;
  created_at: string;
}

const categoryStyles: Record<string, string> = {
  condition: 'bg-warning-soft text-warning',
  surgery: 'bg-medication-soft text-medication',
  dental: 'bg-chart-cat-soft text-chart-cat',
  other: 'bg-surface-container-low text-slate',
};

const categoryIcons: Record<string, typeof Heart> = {
  condition: Heart,
  surgery: Stethoscope,
  dental: Smile,
  other: FileText,
};

const categoryLabels: Record<string, string> = {
  condition: 'Condition',
  surgery: 'Surgery',
  dental: 'Dental',
  other: 'Other',
};

export default function MedicalHistory() {
  const { user } = useAuth();
  const [history, setHistory] = useState<MedicalHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<MedicalHistoryItem | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    category: 'condition' as 'condition' | 'surgery' | 'dental' | 'other',
    onset_date: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Fetch medical history
  useEffect(() => {
    if (user) {
      const fetchHistory = async () => {
        try {
          setLoading(true);
          const { data, error } = await supabase
            .from('medical_history')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
          if (error) throw error;
          setHistory(data || []);
        } catch (err: any) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      };
      fetchHistory();
    }
  }, [user]);

  const openSheet = (item?: MedicalHistoryItem) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        title: item.title,
        category: item.category,
        onset_date: item.onset_date || '',
        notes: item.notes || '',
      });
    } else {
      setEditingItem(null);
      setFormData({ title: '', category: 'condition', onset_date: '', notes: '' });
    }
  };

  const closeSheet = () => {
    setEditingItem(null);
    setFormData({ title: '', category: 'condition', onset_date: '', notes: '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !formData.title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      if (editingItem) {
        const { error } = await supabase
          .from('medical_history')
          .update({
            title: formData.title,
            category: formData.category,
            onset_date: formData.onset_date || null,
            notes: formData.notes || null,
          })
          .eq('id', editingItem.id)
          .eq('user_id', user.id);
        if (error) throw error;
        setSuccess('Medical history updated');
      } else {
        const { error } = await supabase.from('medical_history').insert({
          user_id: user.id,
          title: formData.title,
          category: formData.category,
          onset_date: formData.onset_date || null,
          notes: formData.notes || null,
        });
        if (error) throw error;
        setSuccess('Medical history added');
      }
      closeSheet();
      // Refresh
      const { data } = await supabase
        .from('medical_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setHistory(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this medical history record?')) return;
    setError(null);
    try {
      const { error } = await supabase.from('medical_history').delete().eq('id', id).eq('user_id', user?.id);
      if (error) throw error;
      setSuccess('Medical history deleted');
      setHistory(prev => prev.filter(h => h.id !== id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <Spinner />;
  if (error && history.length === 0) return <ErrorBanner>{error}</ErrorBanner>;

  return (
    <AppShell title="Medical History" subtitle="Track your conditions, surgeries, and dental history" active="records">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      <div className="space-y-5">
        {/* Add History Button */}
        <button
          type="button"
          onClick={() => openSheet()}
          className="surface-card w-full flex items-center justify-center gap-2 p-4 hover:bg-surface-container-low transition-colors group"
        >
          <span className="rounded-2xl p-2 bg-chart-cat-soft text-chart-cat">
            <Plus className="h-5 w-5" />
          </span>
          <span className="font-semibold text-ink">Add Medical History</span>
        </button>

        {/* History List */}
        {history.length === 0 ? (
          <EmptyState
            title="No medical history recorded"
            body="Add your first entry to build a complete picture of your health for your dental team."
            action={
              <button type="button" onClick={() => openSheet()} className="btn-primary">
                Add Medical History
              </button>
            }
          />
        ) : (
          <div className="space-y-3" role="list" aria-label="Medical history records">
            {history.map((item) => {
              const Icon = categoryIcons[item.category];
              return (
                <article
                  key={item.id}
                  className="surface-card p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
                  role="listitem"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-ink truncate">{item.title}</h3>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium shrink-0 ${categoryStyles[item.category]}`}>
                            {categoryLabels[item.category]}
                          </span>
                        </div>
                        <p className="text-sm text-slate mt-1">
                          Added {new Date(item.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <span className={`rounded-full p-2 shrink-0 ${categoryStyles[item.category].replace('bg-', 'bg-').replace('text-', 'text-')}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    {item.onset_date && (
                      <div className="mt-2 flex items-center gap-2 text-sm text-slate">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          <span className="font-medium">Onset:</span> {new Date(item.onset_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                    {item.notes && (
                      <p className="mt-2 text-sm text-slate line-clamp-2">
                        <span className="font-medium">Notes:</span> {item.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                    <button
                      type="button"
                      onClick={() => openSheet(item)}
                      className="btn-secondary p-2 h-9" aria-label={`Edit ${item.title}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="btn-secondary p-2 h-9 text-destructive hover:bg-destructive/10" aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Provider Access Note */}
        <div className="surface-card p-4 border-l-4 border-primary">
          <div className="flex items-start gap-3">
            <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-ink">Provider Access</h4>
              <p className="text-sm text-slate mt-1">
                Connected providers can view your medical history. Only approved providers with an active connection
                can see this information.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Sheet */}
      <Sheet title={editingItem ? 'Edit Medical History' : 'Add Medical History'} onClose={closeSheet}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field id="title" label="Title *">
            <input
              type="text"
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Hypertension, Appendectomy, Root Canal"
              className="field-input"
              required
              maxLength={100}
              autoFocus
            />
          </Field>

          <Field id="category" label="Category *">
            <select
              id="category"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value as 'condition' | 'surgery' | 'dental' | 'other' })}
              className="field-input"
            >
              <option value="condition">Condition (e.g., Diabetes, Hypertension)</option>
              <option value="surgery">Surgery (e.g., Appendectomy, Knee Replacement)</option>
              <option value="dental">Dental History (e.g., Root Canal, Extraction)</option>
              <option value="other">Other</option>
            </select>
          </Field>

          <Field id="onset_date" label="Onset Date">
            <input
              type="date"
              id="onset_date"
              value={formData.onset_date}
              onChange={(e) => setFormData({ ...formData, onset_date: e.target.value })}
              className="field-input"
              max={new Date().toISOString().split('T')[0]}
            />
          </Field>

          <Field id="notes" label="Notes">
            <textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional details, medications related, provider names, etc."
              className="field-input min-h-[80px] resize-y"
              maxLength={500}
            />
          </Field>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={closeSheet}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
              disabled={submitting || !formData.title.trim()}
            >
              {submitting ? 'Saving...' : editingItem ? 'Update' : 'Add'}
            </button>
          </div>
        </form>
      </Sheet>
    </AppShell>
  );
}