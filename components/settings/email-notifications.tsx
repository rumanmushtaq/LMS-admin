"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Mail } from "lucide-react";
import {
  EmailSettingKey,
  EmailSettings,
  getEmailSettings,
  updateEmailSettings,
} from "../../services/emailSettings";

const QUERY_KEY = ["email-settings"];

const GROUPS: {
  title: string;
  hint: string;
  items: { key: EmailSettingKey; label: string }[];
}[] = [
  {
    title: "When a class is approved",
    hint: "Sent as soon as a tutor approves a student's class request.",
    items: [
      { key: "classApprovedTutor", label: "Email the tutor" },
      { key: "classApprovedStudent", label: "Email the student" },
    ],
  },
  {
    title: "30 minutes before a class",
    hint: "Reminder for every scheduled class, private and group.",
    items: [
      { key: "reminder30Tutor", label: "Email the tutor" },
      { key: "reminder30Student", label: "Email the students" },
    ],
  },
  {
    title: "5 minutes before a class",
    hint: "Last-call reminder. Students only.",
    items: [{ key: "reminder5Student", label: "Email the students" }],
  },
];

/** A labelled on/off switch. Module-scoped so it keeps focus across renders. */
const Switch = ({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-[#7047EB]/20 disabled:opacity-50 ${
      checked ? "bg-[#7047EB]" : "bg-gray-300"
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
        checked ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

/**
 * Admin switches for the optional class emails. Each switch saves the moment
 * it is clicked; the backend reads them before every send and skips any email
 * that is switched off.
 */
export default function EmailNotificationsSettings() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<EmailSettingKey | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getEmailSettings,
  });

  const mutation = useMutation({
    mutationFn: (patch: Partial<EmailSettings>) => updateEmailSettings(patch),
    onMutate: async (patch) => {
      setError(null);
      setSavingKey(Object.keys(patch)[0] as EmailSettingKey);
      await queryClient.cancelQueries({ queryKey: QUERY_KEY });
      const previous = queryClient.getQueryData<EmailSettings>(QUERY_KEY);
      if (previous) {
        queryClient.setQueryData<EmailSettings>(QUERY_KEY, {
          ...previous,
          ...patch,
        });
      }
      return { previous };
    },
    onError: (e: any, _patch, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(QUERY_KEY, ctx.previous);
      const m = e?.response?.data?.message || "Could not save the email setting.";
      setError(Array.isArray(m) ? m.join(" · ") : m);
    },
    onSuccess: (fresh) => {
      if (fresh) queryClient.setQueryData(QUERY_KEY, fresh);
    },
    onSettled: () => setSavingKey(null),
  });

  return (
    <div className="rounded-2xl border border-[#ece9f6] bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7047EB]/10 text-[#7047EB]">
          <Mail className="h-4 w-4" />
        </span>
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Class emails
          </h4>
          <p className="mt-1 text-sm text-gray-500">
            Choose which class emails are sent. An email that is switched off
            is skipped. Changes save straight away.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl border border-gray-100 animate-pulse" />
          ))}
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
          Could not load the email settings.
        </div>
      ) : (
        <div className="space-y-3">
          {GROUPS.map((g) => (
            <div key={g.title} className="rounded-xl border border-gray-100 px-4 py-3">
              <p className="font-semibold text-gray-800">{g.title}</p>
              <p className="mb-2 text-xs text-gray-400">{g.hint}</p>
              <div className="space-y-2">
                {g.items.map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-4">
                    <span className="text-sm text-gray-700">{item.label}</span>
                    <div className="flex items-center gap-2">
                      {savingKey === item.key && (
                        <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                      )}
                      <Switch
                        label={`${g.title}: ${item.label}`}
                        checked={!!data[item.key]}
                        disabled={mutation.isPending}
                        onChange={(next) => mutation.mutate({ [item.key]: next })}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
          {error}
        </div>
      )}
    </div>
  );
}
