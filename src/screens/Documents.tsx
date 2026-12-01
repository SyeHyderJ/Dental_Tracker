import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import AppShell from '../components/AppShell';
import { Spinner, ErrorBanner, SuccessBanner, EmptyState, Field } from '../components/ui';
import { Trash2, FileText, Eye, Download } from 'lucide-react';

interface Document {
  id: string;
  user_id: string;
  filename: string;
  mime: string;
  storage_path: string;
  category: 'xray' | 'insurance' | 'referral' | 'other';
  uploaded_at: string;
  size?: number;
}

const categoryStyles: Record<string, string> = {
  xray: 'bg-chart-cat-soft text-chart-cat',
  insurance: 'bg-primary-soft text-primary',
  referral: 'bg-medication-soft text-medication',
  other: 'bg-surface-container-low text-slate',
};

export default function Documents() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    category: 'other' as 'xray' | 'insurance' | 'referral' | 'other',
    file: null as File | null,
  });

  // Fetch documents
  useEffect(() => {
    if (user) {
      const fetchDocuments = async () => {
        try {
          setLoading(true);
          const { data, error } = await supabase
            .from('documents')
            .select('*')
            .eq('user_id', user.id)
            .order('uploaded_at', { ascending: false });
          if (error) throw error;
          setDocuments(data || []);
        } catch (err: any) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      };
      fetchDocuments();
    }
  }, [user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/dicom'];
      if (!allowedTypes.includes(file.type)) {
        setError('Only PDF, JPEG, PNG, WebP, and DICOM files are allowed');
        return;
      }
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB');
        return;
      }
      setFormData(prev => ({ ...prev, file }));
      setError(null);
    }
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, category: e.target.value as 'xray' | 'insurance' | 'referral' | 'other' }));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !formData.file) return;

    setUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      const file = formData.file;
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const storagePath = `${user.id}/${fileName}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('patient-documents')
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Get file size
      // Insert document record
      const { error: insertError } = await supabase.from('documents').insert({
        user_id: user.id,
        filename: file.name,
        mime: file.type,
        storage_path: storagePath,
        category: formData.category,
      });

      if (insertError) {
        // Clean up uploaded file on insert failure
        await supabase.storage.from('patient-documents').remove([storagePath]);
        throw insertError;
      }

      setSuccess('Document uploaded successfully');
      setFormData({ category: 'other', file: null });

      // Refresh
      const { data } = await supabase
        .from('documents')
        .select('*')
        .eq('user_id', user.id)
        .order('uploaded_at', { ascending: false });
      setDocuments(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDelete = async (doc: Document) => {
    if (!window.confirm('Are you sure you want to delete this document?')) return;
    setError(null);
    try {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('patient-documents')
        .remove([doc.storage_path]);
      if (storageError) throw storageError;

      // Delete from database
      const { error } = await supabase.from('documents').delete().eq('id', doc.id).eq('user_id', user?.id);
      if (error) throw error;

      setSuccess('Document deleted');
      setDocuments(prev => prev.filter(d => d.id !== doc.id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleView = async (doc: Document) => {
    try {
      const { data, error } = await supabase.storage
        .from('patient-documents')
        .createSignedUrl(doc.storage_path, 60 * 60); // 1 hour expiry

      if (error) throw error;
      if (data?.signedUrl) {
        window.open(data.signedUrl, '_blank');
      }
    } catch (err: any) {
      setError('Failed to open document: ' + err.message);
    }
  };

  const handleDownload = async (doc: Document) => {
    try {
      const { data, error } = await supabase.storage
        .from('patient-documents')
        .createSignedUrl(doc.storage_path, 60 * 60);

      if (error) throw error;
      if (data?.signedUrl) {
        const link = document.createElement('a');
        link.href = data.signedUrl;
        link.download = doc.filename;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      setError('Failed to download document: ' + err.message);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (mime: string) => {
    if (mime.startsWith('image/')) return '🖼️';
    if (mime === 'application/pdf') return '📄';
    if (mime === 'application/dicom') return '🏥';
    return '📎';
  };

  if (loading) return <Spinner />;
  if (error && documents.length === 0) return <ErrorBanner>{error}</ErrorBanner>;

  return (
    <AppShell title="Documents" subtitle="Upload and manage your dental documents" active="records">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      <div className="space-y-5">
        {/* Upload Section */}
        <div className="surface-card p-4">
          <h3 className="font-semibold text-ink mb-4">Upload Document</h3>
          <form onSubmit={handleUpload} className="space-y-4">
            <Field id="document-file" label="File *">
              <input
                type="file"
                id="document-file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm"
                onChange={handleFileChange}
                className="field-input"
                required
                disabled={uploading}
              />
              <p className="text-xs text-slate mt-1">PDF, JPEG, PNG, WebP, or DICOM (max 10MB)</p>
            </Field>

            <Field id="document-category" label="Category *">
              <select
                id="document-category"
                value={formData.category}
                onChange={handleCategoryChange}
                className="field-input"
                disabled={uploading}
              >
                <option value="xray">X-Ray / Imaging</option>
                <option value="insurance">Insurance</option>
                <option value="referral">Referral Letter</option>
                <option value="other">Other</option>
              </select>
            </Field>

            {uploadProgress !== null && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 bg-surface-container-low rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFormData({ category: 'other', file: null })}
                className="btn-secondary flex-1"
                disabled={uploading}
              >
                Clear
              </button>
              <button
                type="submit"
                className="btn-primary flex-1"
                disabled={uploading || !formData.file}
              >
                {uploading ? 'Uploading...' : 'Upload Document'}
              </button>
            </div>
          </form>
        </div>

        {/* Documents List */}
        {documents.length === 0 ? (
          <EmptyState
            title="No documents uploaded"
            body="Upload your first document to keep your dental records organized and accessible."
            action={
              <button type="button" onClick={() => document.getElementById('document-file')?.click()} className="btn-primary">
                Upload Document
              </button>
            }
          />
        ) : (
          <div className="space-y-3" role="list" aria-label="Documents">
            {documents.map((doc) => (
              <article
                key={doc.id}
                className="surface-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                role="listitem"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <span className="text-3xl shrink-0" aria-hidden="true">{getFileIcon(doc.mime)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-ink truncate">{doc.filename}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium shrink-0 ${categoryStyles[doc.category]}`}>
                        {doc.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-sm text-slate flex-wrap">
                      <span>{formatFileSize(doc.size || 0)}</span>
                      <span>{new Date(doc.uploaded_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                  <button
                    type="button"
                    onClick={() => handleView(doc)}
                    className="btn-secondary p-2 h-9" aria-label={`View ${doc.filename}`}
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="btn-secondary p-2 h-9" aria-label={`Download ${doc.filename}`}
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc)}
                    className="btn-secondary p-2 h-9 text-destructive hover:bg-destructive/10" aria-label={`Delete ${doc.filename}`}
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
            <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-ink">Provider Access</h4>
              <p className="text-sm text-slate mt-1">
                Connected providers can view your uploaded documents. Only approved providers with an active connection
                can see this information.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}