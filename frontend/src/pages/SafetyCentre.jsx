import React from 'react';
import { ShieldCheck, AlertTriangle, Lock, Eye, Flag, FileCheck2 } from 'lucide-react';
import { Badge } from '../components/common/Badge';

export const SafetyCentre = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 min-h-screen">
      <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-3">
        <Badge variant="saffron" size="xs">
          <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Trust &amp; Safety Centre
        </Badge>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
          ArtistHub <span className="text-accent-text italic">Safety Centre</span>
        </h1>
        <p className="text-sm text-muted max-w-2xl">
          Guidelines to protect regional artists, producers, mentors, and venues from fake casting calls, impersonation, and payment fraud.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-card bg-surface border border-line space-y-2.5">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" /> Identifying Fake Casting Calls
          </h2>
          <ul className="text-xs text-muted space-y-1.5 list-disc pl-4">
            <li>Never pay an upfront registration fee or security deposit to audition.</li>
            <li>Always check for the Verified Producer / Verified Casting Call badge.</li>
            <li>Report shortened external payment links or requests for sensitive personal documents.</li>
          </ul>
        </div>

        <div className="p-6 rounded-card bg-surface border border-line space-y-2.5">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Lock className="w-5 h-5 text-accent-text" /> Safe Payment Practices
          </h2>
          <ul className="text-xs text-muted space-y-1.5 list-disc pl-4">
            <li>Use ArtistHub&apos;s verified checkout or record offline payments with transaction references.</li>
            <li>ArtistHub never stores card numbers, CVVs, or UPI PINs.</li>
            <li>Raise a Payment Dispute in your dashboard if agreed fees remain unpaid past due date.</li>
          </ul>
        </div>

        <div className="p-6 rounded-card bg-surface border border-line space-y-2.5">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Eye className="w-5 h-5 text-emerald-700" /> Privacy &amp; DPDP Act 2023
          </h2>
          <ul className="text-xs text-muted space-y-1.5 list-disc pl-4">
            <li>Artist portfolios are strictly hidden from other artists and logged-out visitors.</li>
            <li>Identity verification documents are hashed/restricted to authorized Trust &amp; Safety reviewers.</li>
            <li>You can export or permanently delete your account data anytime from Account Settings.</li>
          </ul>
        </div>

        <div className="p-6 rounded-card bg-surface border border-line space-y-2.5">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Flag className="w-5 h-5 text-maroon" /> Reporting &amp; Blocking
          </h2>
          <ul className="text-xs text-muted space-y-1.5 list-disc pl-4">
            <li>Use the Block or Report button inside any conversation or casting call.</li>
            <li>Every administrative moderation decision is logged in an immutable audit trail.</li>
            <li>Restricted accounts can submit an appeal for human review.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default SafetyCentre;
