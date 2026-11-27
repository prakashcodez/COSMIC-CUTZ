import React, { useState, useRef, useEffect } from "react";
import { CaretDown, CaretUp, Check } from "@phosphor-icons/react";

export function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select an option",
  disabled = false,
  className = "",
  ariaLabel = "Select option",
  defaultOpen = false,
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const containerRef = useRef(null);

  // Find selected item
  const selectedOption = options.find((opt) => String(opt.value) === String(value));

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setIsOpen((prev) => !prev);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        const currentIndex = options.findIndex((opt) => String(opt.value) === String(value));
        const nextIndex = (currentIndex + 1) % options.length;
        onChange(options[nextIndex].value);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        const currentIndex = options.findIndex((opt) => String(opt.value) === String(value));
        const prevIndex = (currentIndex - 1 + options.length) % options.length;
        onChange(options[prevIndex].value);
      }
    }
  };

  const handleSelect = (option) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${disabled ? "disabled" : ""} ${className}`}
    >
      <button
        type="button"
        className={`custom-select-trigger ${isOpen ? "open" : ""}`}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        disabled={disabled}
      >
        <span className="custom-select-trigger-content">
          {selectedOption?.icon && (
            <span className="custom-select-icon">
              {React.createElement(selectedOption.icon, { size: 15, weight: "bold" })}
            </span>
          )}
          <span className="custom-select-label">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <span className="custom-select-caret">
          {isOpen ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />}
        </span>
      </button>

      {isOpen && (
        <ul
          className="custom-select-menu"
          role="listbox"
          tabIndex={-1}
        >
          {options.map((option) => {
            const isSelected = String(option.value) === String(value);
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                className={`custom-select-option ${isSelected ? "selected" : ""} ${
                  option.disabled ? "disabled" : ""
                }`}
                onClick={() => handleSelect(option)}
              >
                <div className="custom-select-option-content">
                  {option.icon && (
                    <span className="custom-select-option-icon">
                      {React.createElement(option.icon, {
                        size: 15,
                        weight: isSelected ? "fill" : "regular",
                      })}
                    </span>
                  )}
                  <span className="custom-select-option-label">{option.label}</span>
                </div>
                {isSelected && (
                  <Check size={14} weight="bold" className="custom-select-check" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
