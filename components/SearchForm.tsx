"use client";

import { FormEvent, useState } from "react";

export interface SearchFormValues {
  state: string;
  county: string;
  maxOverallRating: number;
}

export default function SearchForm({
  onSearch,
  loading,
  initialValues,
}: {
  onSearch: (values: SearchFormValues) => void;
  loading: boolean;
  initialValues: SearchFormValues;
}) {
  const [state, setState] = useState(initialValues.state);
  const [county, setCounty] = useState(initialValues.county);
  const [maxOverallRating, setMaxOverallRating] = useState(initialValues.maxOverallRating);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSearch({ state: state.trim().toUpperCase(), county: county.trim(), maxOverallRating });
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <div className="form-row">
        <div className="field">
          <label htmlFor="state">State</label>
          <input
            id="state"
            value={state}
            onChange={(e) => setState(e.target.value)}
            maxLength={2}
            placeholder="SC"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="county">County</label>
          <input
            id="county"
            value={county}
            onChange={(e) => setCounty(e.target.value)}
            placeholder="Charleston"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="rating">Overall rating (and below)</label>
          <select id="rating" value={maxOverallRating} onChange={(e) => setMaxOverallRating(Number(e.target.value))}>
            <option value={1}>1 star only</option>
            <option value={2}>2 stars and below</option>
            <option value={3}>3 stars and below</option>
          </select>
        </div>
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Searching…" : "Find facilities"}
        </button>
      </div>
    </form>
  );
}
