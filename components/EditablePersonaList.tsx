/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef, useEffect } from 'react';

interface Persona {
    name: string;
    prompt: string;
}

interface EditablePersonaListProps {
    personas: Persona[];
    onPersonaNameChange: (index: number, newName: string) => void;
}

const EditablePersonaList: React.FC<EditablePersonaListProps> = ({ personas, onPersonaNameChange }) => {
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [currentValue, setCurrentValue] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (editingIndex !== null && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [editingIndex]);

    const handleEdit = (index: number) => {
        setEditingIndex(index);
        setCurrentValue(personas[index].name);
    };

    const handleSave = () => {
        if (editingIndex !== null) {
            onPersonaNameChange(editingIndex, currentValue);
        }
        setEditingIndex(null);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleSave();
        } else if (e.key === 'Escape') {
            setEditingIndex(null);
        }
    };

    return (
        <div className="w-full bg-white/5 border border-white/10 rounded-lg p-4 backdrop-blur-sm">
            <h3 className="font-permanent-marker text-lg text-yellow-400 mb-3 text-center">Customize Your Personas</h3>
            <ul className="space-y-2">
                {personas.map((persona, index) => (
                    <li key={index} className="flex items-center justify-between p-2 rounded-md hover:bg-white/10 transition-colors duration-200 group">
                        {editingIndex === index ? (
                            <input
                                ref={inputRef}
                                type="text"
                                value={currentValue}
                                onChange={(e) => setCurrentValue(e.target.value)}
                                onBlur={handleSave}
                                onKeyDown={handleKeyDown}
                                className="w-full bg-transparent text-neutral-100 outline-none border-b-2 border-yellow-400/50 focus:border-yellow-400"
                                maxLength={25}
                            />
                        ) : (
                            <>
                                <span className="text-neutral-200">{persona.name}</span>
                                <button
                                    onClick={() => handleEdit(index)}
                                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity text-neutral-400 hover:text-white"
                                    aria-label={`Edit ${persona.name} persona`}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                                        <path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" />
                                        <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" />
                                    </svg>
                                </button>
                            </>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default EditablePersonaList;