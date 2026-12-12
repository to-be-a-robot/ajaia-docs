export function ViewOnlyBanner({ ownerName }: { ownerName: string }) {
  return (
    <div className="banner banner-info" role="status">
      <p>
        <strong>View only.</strong> Shared by {ownerName}.
      </p>
    </div>
  );
}
