import { useState } from 'react';
import { updateProfile } from '../api/profile';
import { useNavigate } from 'react-router-dom';

function Profile() {
  const [displayName, setDisplayName] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async () => {
    try {
      await updateProfile(displayName);

      console.log('Display name saved');

      navigate('/profile1', {
  replace: true,
});

    } catch (error) {
      console.error('Failed to save display name:', error);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-black text-white">
      <div className="flex h-[200px] w-[500px] flex-col gap-4 bg-black p-10">

        <p className="text-white">
          Please enter display name!
        </p>

        <input
          type="text"
          placeholder="Display Name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="w-full rounded-lg border border-white/10 px-4 py-3 text-white placeholder-[#838181]"
        />

        <button
          type="button"
          onClick={handleSubmit}
          className="ml-auto w-[100px] rounded-lg bg-[#c6ff3d] text-black py-2"
        >
          Submit
        </button>

      </div>
    </div>
  );
}

export default Profile;