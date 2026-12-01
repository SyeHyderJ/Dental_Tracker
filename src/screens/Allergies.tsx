import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import AppShell from '../components/AppShell';
import { Spinner, ErrorBanner, SuccessBanner, EmptyState, Field, Sheet } from '../components/ui';
import { Plus, Trash2, Edit2, Shield } from 'lucide-react';

interface Allergy {
  id: string;
  user_id: string;
  allergen: string;
  reaction?: string | null;
  severity: 'mild' | 'moderate' | 'severe';
  notes?: string | null;
  created_at: string;
}

const severityStyles: Record<string, string> = {
  mild: 'bg-healthy-soft text-healthy',
  moderate: 'bg-medication-soft text-medication',
  severe: 'bg-warning-soft text-warning',
};

export default function Allergies() {
  const { user } = useAuth();
  const [allergies, setAllergies] = useState<Allergy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingAllergy, setEditingAllergy] = useState<Allergy | null>(null);
  const [formData, setFormData] = useState({
    allergen: '',
    reaction: '',
    severity: 'mild' as 'mild' | 'moderate' | 'severe',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Fetch allergies
  useEffect(() => {
    if (user) {
      const fetchAllergies = async () => {
        try {
          setLoading(true);
          const { data, error } = await supabase
            .from('allergies')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
          if (error) throw error;
          setAllergies(data || []);
        } catch (err: any) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      };
      fetchAllergies();
    }
  }, [user]);

  const openSheet = (allergy?: Allergy) => {
    if (allergy) {
      setEditingAllergy(allergy);
      setFormData({
        allergen: allergy.allergen,
        reaction: allergy.reaction || '',
        severity: allergy.severity,
        notes: allergy.notes || '',
      });
    } else {
      setEditingAllergy(null);
      setFormData({ allergen: '', reaction: '', severity: 'mild', notes: '' });
    }
  };

  const closeSheet = () => {
    setEditingAllergy(null);
    setFormData({ allergen: '', reaction: '', severity: 'mild', notes: '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !formData.allergen.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      if (editingAllergy) {
        const { error } = await supabase
          .from('allergies')
          .update({
            allergen: formData.allergen,
            reaction: formData.reaction || null,
            severity: formData.severity,
            notes: formData.notes || null,
          })
          .eq('id', editingAllergy.id)
          .eq('user_id', user.id);
        if (error) throw error;
        setSuccess('Allergy updated');
      } else {
        const { error } = await supabase.from('allergies').insert({
          user_id: user.id,
          allergen: formData.allergen,
          reaction: formData.reaction || null,
          severity: formData.severity,
          notes: formData.notes || null,
        });
        if (error) throw error;
        setSuccess('Allergy added');
      }
      closeSheet();
      // Refresh
      const { data } = await supabase
        .from('allergies')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setAllergies(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this allergy record?')) return;
    setError(null);
    try {
      const { error } = await supabase.from('allergies').delete().eq('id', id).eq('user_id', user?.id);
      if (error) throw error;
      setSuccess('Allergy deleted');
      setAllergies(prev => prev.filter(a => a.id !== id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <Spinner />;
  if (error && allergies.length === 0) return <ErrorBanner>{error}</ErrorBanner>;

  return (
    <AppShell title="Allergies" subtitle="Track and manage your known allergies" active="records">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      <div className="space-y-5">
        {/* Add Allergy Button */}
        <button
          type="button"
          onClick={() => openSheet()}
          className="surface-card w-full flex items-center justify-center gap-2 p-4 hover:bg-surface-container-low transition-colors group"
        >
          <span className="rounded-2xl p-2 bg-allergy-soft text-allergy">
            <Plus className="h-5 w-5" />
          </span>
          <span className="font-semibold text-ink">Add Allergy</span>
        </button>

        {/* Allergies List */}
        {allergies.length === 0 ? (
          <EmptyState
            title="No allergies recorded"
            body="Add your first allergy to keep your health records complete and shareable with providers."
            action={
              <button type="button" onClick={() => openSheet()} className="btn-primary">
                Add Allergy
              </button>
            }
          />
        ) : (
          <div className="space-y-3" role="list" aria-label="Allergy records">
            {allergies.map((allergy) => (
              <article
                key={allergy.id}
                className="surface-card p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
                role="listitem"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-ink truncate">{allergy.allergen}</h3>
                      <p className="text-sm text-slate mt-1">
                        Added {new Date(allergy.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium shrink-0 ${severityStyles[allergy.severity]}`}>
                      {allergy.severity}
                    </span>
                  </div>
                  {allergy.reaction && (
                    <p className="mt-2 text-sm text-slate">
                      <span className="font-medium">Reaction:</span> {allergy.reaction}
                    </p>
                  )}
                  {allergy.notes && (
                    <p className="mt-2 text-sm text-slate line-clamp-2">
                      <span className="font-medium">Notes:</span> {allergy.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                  <button
                    type="button"
                    onClick={() => openSheet(allergy)}
                    className="btn-secondary p-2 h-9" aria-label={`Edit ${allergy.allergen}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(allergy.id)}
                    className="btn-secondary p-2 h-9 text-destructive hover:bg-destructive/10" aria-label={`Delete ${allergy.allergen}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Provider Access Note */}
        <div className="surface-card p-4 border-l-4 border-primary">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-ink">Provider Access</h4>
              <p className="text-sm text-slate mt-1">
                Connected providers can view your allergy list. Only approved providers with an active connection
                can see this information.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Sheet */}
      <Sheet title={editingAllergy ? 'Edit Allergy' : 'Add Allergy'} onClose={closeSheet}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field id="allergen" label="Allergen *">
            <input
              type="text"
              id="allergen"
              value={formData.allergen}
              onChange={(e) => setFormData({ ...formData, allergen: e.target.value })}
              placeholder="e.g., Penicillin, Latex, Peanuts"
              className="field-input"
              required
              maxLength={100}
              autoFocus
            />
          </Field>

          <Field id="reaction" label="Reaction">
            <input
              type="text"
              id="reaction"
              value={formData.reaction}
              onChange={(e) => setFormData({ ...formData, reaction: e.target.value })}
              placeholder="e.g., Hives, swelling, anaphylaxis"
              className="field-input"
              maxLength={200}
            />
          </Field>

          <Field id="severity" label="Severity *">
            <select
              id="severity"
              value={formData.severity}
              onChange={(e) => setFormData({ ...formData, severity: e.target.value as 'mild' | 'moderate' | 'severe' })}
              className="field-input"
            >
              <option value="mild">Mild</option>
              <option value="moderate">Moderate</option>
              <option value="severe">Severe</option>
            </select>
          </Field>

          <Field id="notes" label="Notes">
            <textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional details..."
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
              disabled={submitting || !formData.allergen.trim()}
            >
              {submitting ? 'Saving...' : editingAllergy ? 'Update' : 'Add'}
            </button>
          </div>
        </form>
      </Sheet>
    </AppShell>
  );
}