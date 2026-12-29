import { useEffect, useRef, useState } from 'react';
import { FiShield, FiUpload, FiX } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export default function BecomeExhibitorDialog({ onClose, onStatusChange }) {
  const { user, applyExhibitor, getExhibitorStatus } = useAuth();
  const [form, setForm] = useState({
    companyName: '',
    businessCategory: '',
    businessDescription: '',
    businessAddress: '',
    phoneNumber: '',
    website: '',
    productsServices: '',
    preferredBoothType: '',
    exhibitorReason: ''
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [productFiles, setProductFiles] = useState([]);
  const [productPreviews, setProductPreviews] = useState([]);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [applicationStatus, setApplicationStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [statusAttempt, setStatusAttempt] = useState(0);
  const inFlight = useRef(false);
  const logoInputRef = useRef(null);
  const productInputRef = useRef(null);
  const logoPreviewRef = useRef('');
  const productPreviewsRef = useRef([]);

  useEffect(() => {
    logoPreviewRef.current = logoPreview;
  }, [logoPreview]);
  useEffect(() => {
    productPreviewsRef.current = productPreviews;
  }, [productPreviews]);
  useEffect(() => () => {
    if (logoPreviewRef.current?.startsWith('blob:')) URL.revokeObjectURL(logoPreviewRef.current);
    productPreviewsRef.current.forEach(preview => {
      if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    });
  }, []);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    setStatusError('');
    getExhibitorStatus()
      .then(status => {
        if (active) {
          setApplicationStatus(status);
          onStatusChange?.(status);
        }
      })
      .catch(requestError => {
        if (active) setStatusError(requestError?.message || 'Unable to check your exhibitor application status.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => { active = false; };
  }, [getExhibitorStatus, onStatusChange, statusAttempt]);

  const retryStatusCheck = () => {
    setStatusError('');
    setStatusLoading(true);
    setStatusAttempt(attempt => attempt + 1);
  };

  const submitApplication = async event => {
    event.preventDefault();
    if (inFlight.current) return;
    if (user?.role !== 'attendee') {
      setError('Only signed-in attendee accounts can apply as exhibitors.');
      return;
    }

    const companyName = form.companyName.trim();
    if (companyName.length < 2 || companyName.length > 100) {
      setError('Company name must be between 2 and 100 characters.');
      return;
    }
    if (!consent) {
      setError('Confirm that you are authorized to represent this company.');
      return;
    }
    const requiredTextFields = [
      ['Business category', form.businessCategory],
      ['Business description', form.businessDescription],
      ['Business address', form.businessAddress],
      ['Phone number', form.phoneNumber],
      ['Products/services details', form.productsServices],
      ['Preferred booth type', form.preferredBoothType],
      ['Why you want to become an exhibitor', form.exhibitorReason]
    ];
    const missingField = requiredTextFields.find(([, value]) => !String(value || '').trim());
    if (missingField) {
      setError(`${missingField[0]} is required.`);
      return;
    }
    if (!/^[+]?[\d\s().-]{7,20}$/.test(form.phoneNumber.trim())) {
      setError('Enter a valid phone number.');
      return;
    }
    if (form.website.trim()) {
      try {
        const website = new URL(form.website.trim());
        if (!['http:', 'https:'].includes(website.protocol)) throw new Error();
      } catch {
        setError('Enter a valid website URL beginning with http:// or https://.');
        return;
      }
    }

    inFlight.current = true;
    setLoading(true);
    setError('');
    try {
      const application = await applyExhibitor({
        companyName,
        businessCategory: form.businessCategory,
        businessDescription: form.businessDescription.trim(),
        businessAddress: form.businessAddress.trim(),
        phoneNumber: form.phoneNumber.trim(),
        website: form.website.trim(),
        productsServices: form.productsServices.trim(),
        preferredBoothType: form.preferredBoothType,
        exhibitorReason: form.exhibitorReason.trim(),
        logoFile,
        productFiles
      });
      setApplicationStatus('pending');
      onStatusChange?.('pending');
      setSuccessMessage(application.applicationStatus === 'pending'
        ? 'Your exhibitor application was submitted and is pending organizer approval.'
        : application.message || 'Your exhibitor application was submitted for review.');
    } catch (requestError) {
      setError(requestError?.message || 'We could not submit your application. Please try again.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  const updateField = event => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  };

  const selectLogo = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Company logo must be a PNG, JPG, or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Company logo must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setError('');
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const selectProductImages = event => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const invalid = files.find(file =>
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024
    );
    if (invalid) {
      setError('Product images must be PNG, JPG, or WebP and 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setError('');
    setProductFiles(files);
    setProductPreviews(files.map(file => URL.createObjectURL(file)));
  };

  const removeProductImage = index => {
    setProductFiles(current => current.filter((_, itemIndex) => itemIndex !== index));
    setProductPreviews(current => current.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        className="form-dialog become-exhibitor-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exhibitor-application-title"
      >
        <div className="dialog-title">
          <div>
            <span className="upgrade-eyebrow">ATTENDEE ACCOUNT</span>
            <h3 id="exhibitor-application-title">
              {successMessage ? 'Application submitted' : 'Become an exhibitor'}
            </h3>
          </div>
          <button type="button" aria-label="Close dialog" disabled={loading} onClick={onClose}>×</button>
        </div>
        <p className="upgrade-copy">Set up your company profile to apply for booth space and present your products at upcoming events.</p>
        <div className="upgrade-account-card">
          <span className="upgrade-account-icon"><FiShield /></span>
          <div><small>Signed in as</small><b>{user?.name}</b><span>{user?.email}</span></div>
        </div>

        {successMessage ? (
          <>
            <p role="status">{successMessage}</p>
            <div className="dialog-actions">
            <button type="button" className="btn btn-dark" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
            {statusLoading && <p role="status">Checking your exhibitor application status…</p>}
            {statusError && (
              <>
                <p className="form-error" role="alert">{statusError}</p>
                <div className="dialog-actions">
                  <button type="button" className="btn btn-outline-dark" onClick={retryStatusCheck}>Retry status check</button>
                </div>
              </>
            )}
            {!statusLoading && !statusError && applicationStatus === 'pending' && (
              <p className="exhibitor-approval-notice" role="status">Your exhibitor application is pending organizer approval.</p>
            )}
            {!statusLoading && !statusError && applicationStatus === 'none' && (
              <p className="exhibitor-approval-notice" role="status">No exhibitor application has been submitted yet.</p>
            )}
            {!statusLoading && !statusError && applicationStatus === 'approved' && (
              <p className="exhibitor-approval-notice" role="status">Your exhibitor application has been approved.</p>
            )}
            {!statusLoading && !statusError && applicationStatus === 'rejected' && (
              <p className="exhibitor-approval-notice" role="status">Your previous application was rejected. You can submit a new application.</p>
            )}
            {!statusLoading && !statusError && !['pending', 'approved'].includes(applicationStatus) && (
              <form onSubmit={submitApplication}>
                <div className="become-exhibitor-form-grid">
                <label className="upgrade-company-label full" htmlFor="exhibitor-company">
                  Company name <span className="required-mark">*</span>
                  <input
                    id="exhibitor-company"
                    aria-label="Company name"
                    autoFocus
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.companyName}
                    onChange={updateField}
                    name="companyName"
                    placeholder="Enter your company name"
                  />
                </label>
                <label>
                  Business category <span className="required-mark">*</span>
                  <select name="businessCategory" aria-label="Business category" required value={form.businessCategory} onChange={updateField}>
                    <option value="">Select category</option>
                    {['Technology', 'Education', 'Healthcare', 'Fashion', 'Food & Beverages', 'Beauty & Cosmetics', 'Other'].map(category => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label>
                  Preferred booth type <span className="required-mark">*</span>
                  <select name="preferredBoothType" aria-label="Preferred booth type" required value={form.preferredBoothType} onChange={updateField}>
                    <option value="">Select booth type</option>
                    <option>Standard</option>
                    <option>Premium</option>
                    <option>Custom</option>
                  </select>
                </label>
                <label className="full">
                  Business description <span className="required-mark">*</span>
                  <textarea name="businessDescription" aria-label="Business description" required minLength={20} maxLength={1500} value={form.businessDescription} onChange={updateField} placeholder="Describe your business, market, and mission." />
                </label>
                <label>
                  Business address <span className="required-mark">*</span>
                  <input name="businessAddress" aria-label="Business address" required maxLength={300} value={form.businessAddress} onChange={updateField} placeholder="Street, city, country" />
                </label>
                <label>
                  Phone number <span className="required-mark">*</span>
                  <input name="phoneNumber" aria-label="Phone number" type="tel" required value={form.phoneNumber} onChange={updateField} placeholder="+92 300 1234567" />
                </label>
                <label className="full">
                  Company website <span className="optional-mark">(optional)</span>
                  <input name="website" aria-label="Company website" type="url" value={form.website} onChange={updateField} placeholder="https://www.example.com" />
                </label>
                <label className="full">
                  Products/services details <span className="required-mark">*</span>
                  <textarea name="productsServices" aria-label="Products/services details" required minLength={20} maxLength={2000} value={form.productsServices} onChange={updateField} placeholder="Describe the products or services you plan to showcase." />
                </label>
                <label className="full">
                  Why do you want to become an exhibitor? <span className="required-mark">*</span>
                  <textarea name="exhibitorReason" aria-label="Why do you want to become an exhibitor?" required minLength={20} maxLength={1500} value={form.exhibitorReason} onChange={updateField} placeholder="Tell the organizer what you hope to achieve." />
                </label>
                <div className="become-exhibitor-upload full">
                  <div><strong>Company logo <span className="optional-mark">(optional)</span></strong><small>PNG, JPG or WebP · Maximum 5 MB</small></div>
                  {logoPreview && <img className="become-exhibitor-logo-preview" src={logoPreview} alt="Company logo preview" />}
                  <button type="button" className="btn btn-outline-dark" onClick={() => logoInputRef.current?.click()}><FiUpload /> {logoFile ? 'Change logo' : 'Add company logo'}</button>
                  {logoFile && <button type="button" className="become-exhibitor-remove" onClick={() => { setLogoFile(null); setLogoPreview(''); if (logoInputRef.current) logoInputRef.current.value = ''; }}><FiX /> Remove logo</button>}
                  <input ref={logoInputRef} className="become-exhibitor-file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={selectLogo} />
                </div>
                <div className="become-exhibitor-upload full">
                  <div><strong>Product images <span className="optional-mark">(optional)</span></strong><small>Select multiple PNG, JPG or WebP images · 5 MB each</small></div>
                  <button type="button" className="btn btn-outline-dark" onClick={() => productInputRef.current?.click()}><FiUpload /> Add product images</button>
                  <input ref={productInputRef} className="become-exhibitor-file-input" type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={selectProductImages} />
                  {productPreviews.length > 0 && <div className="become-exhibitor-product-previews">{productPreviews.map((preview, index) => <div key={preview}><img src={preview} alt={`Product preview ${index + 1}`} /><button type="button" aria-label={`Remove product image ${index + 1}`} onClick={() => removeProductImage(index)}><FiX /></button></div>)}</div>}
                </div>
                </div>
                <label className="upgrade-consent">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={event => setConsent(event.target.checked)}
                  />
                  <span>I confirm that I’m authorized to represent this company.</span>
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="dialog-actions">
                  <button type="button" className="btn btn-light" disabled={loading} onClick={onClose}>Cancel</button>
                  <button className="btn sign-in-button" disabled={loading || !form.companyName.trim() || !consent}>
                    {loading ? 'Submitting…' : 'Submit application'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
