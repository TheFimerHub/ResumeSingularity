import { MessageDialog } from './components.jsx';

export function InvitationPreview({ recipient, project, open, onDismiss }) {
  return (
    <MessageDialog open={open} title="Предпросмотр приглашения"
      description={`Получатель: ${recipient}. Приглашение пока нельзя отправить.`}
      onDismiss={onDismiss}
      content={<blockquote className="ds-message-dialog__preview">
        Здравствуйте! Меня заинтересовал ваш проект «{project}».
        Хотелось бы обсудить сотрудничество. Вам было бы интересно?
      </blockquote>} />
  );
}
