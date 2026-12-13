import React from 'react';

export const PillToggle: React.FC<{
  label:string; on:boolean; onClick:()=>void; disabled?:boolean;
}> = ({label, on, onClick, disabled}) => (
  <button className="action quiet" aria-pressed={on} disabled={disabled} onClick={onClick}>{label}</button>
);
