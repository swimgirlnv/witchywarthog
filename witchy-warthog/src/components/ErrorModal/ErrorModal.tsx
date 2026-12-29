import React from 'react';
import { ConfirmButton } from '../PlayerActions/controls';
import { art } from '../ui/art';
import Dialog from '../ui/Dialog';

interface ErrorModalProps {
  message: string;
  onClose: () => void;
}

const ErrorModal: React.FC<ErrorModalProps> = ({ message, onClose }) => (
  <Dialog title="That didn't work" size="small" onClose={onClose} footer={<ConfirmButton onClick={onClose}>OK</ConfirmButton>}>
    <div className="ww-notice">
      <img src={art('https://i.imgur.com/yLSnSMS.png')} alt="" />
      <p>{message}</p>
    </div>
  </Dialog>
);

export default ErrorModal;
