import './stepperFooter.css';

export function StepProgress({ currentStep, totalSteps, maxReachableStep, onStepSelect, stepLabels, disabled = false }) {
    const reachable = Math.max(1, Math.min(totalSteps, maxReachableStep || currentStep));

    return (
        <nav className="stepperFooter__progress" aria-label="Прогресс шагов">
            {Array.from({ length: totalSteps }, (_, index) => {
                const stepNumber = index + 1;
                const isActive = index < currentStep;
                const isCurrent = stepNumber === currentStep;
                const isReachable = stepNumber <= reachable;
                const label = stepLabels?.[index];
                const stepName = label ? `Шаг ${stepNumber}. ${label}` : `Шаг ${stepNumber}`;

                return (
                    <button
                        key={stepNumber}
                        type="button"
                        aria-current={isCurrent ? 'step' : undefined}
                        aria-label={stepName}
                        disabled={disabled || !isReachable}
                        className={
                            'stepperFooter__step'
                            + (isActive ? ' is-active' : '')
                            + (isCurrent ? ' is-current' : '')
                            + (isReachable ? ' is-reachable' : '')
                        }
                        onClick={() => { if (!isCurrent) onStepSelect?.(stepNumber); }}
                    >
                        {(isReachable || label) && !disabled ? (
                            <span className="stepperFooter__stepHint" aria-hidden="true">
                                <span className="stepperFooter__stepHintText">{stepName}</span>
                                <span className="stepperFooter__stepHintArrow" />
                            </span>
                        ) : null}
                    </button>
                );
            })}
        </nav>
    );
}

const StepperFooter = ({
    currentStep = 1,
    totalSteps = 8,
    maxReachableStep = 1,
    onBack,
    onNext,
    onSkip,
    onSave,
    onStepSelect,
    nextDisabled = false,
    nextHidden = false,
    showSkip = false,
    hideBack = false,
    title = 'Оформление карточки',
}) => {
    const canGoBack = !hideBack && currentStep > 1;
    return (
        <div className="stepperFooter">
            <StepProgress
                currentStep={currentStep}
                totalSteps={totalSteps}
                maxReachableStep={maxReachableStep}
                onStepSelect={onStepSelect}
            />
            <div className="stepperFooter__bar">
                <div className="stepperFooter__lead">
                    <div className="stepperFooter__copy">
                        <p className="stepperFooter__subtitle">{title}</p>
                        <p className="stepperFooter__stepLabel">
                            Шаг {currentStep} из {totalSteps}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="stepperFooter__saveProgress"
                        onClick={onSave}
                    >
                        Сохранить прогресс
                    </button>
                </div>

                <div className="stepperFooter__actions">
                    {canGoBack ? (
                        <button
                            type="button"
                            className="stepperFooter__nav stepperFooter__nav--back"
                            onClick={onBack}
                        >
                            Назад
                        </button>
                    ) : null}
                    {showSkip ? (
                        <button
                            type="button"
                            className="stepperFooter__nav stepperFooter__nav--skip"
                            onClick={onSkip}
                        >
                            Пропустить
                        </button>
                    ) : null}
                    {!nextHidden && (
                        <button
                            type="button"
                            className="stepperFooter__nav stepperFooter__nav--next"
                            onClick={onNext}
                            disabled={nextDisabled}
                        >
                            Далее
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StepperFooter;
