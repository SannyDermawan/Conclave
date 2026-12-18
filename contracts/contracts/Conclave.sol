// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint64, externalEbool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";

/// @title Conclave
/// @notice A multisig treasury where payment amounts and every signer's vote stay encrypted.
///         Votes are tallied on ciphertext. Only one bit is ever revealed: whether the proposal passed.
/// @dev There is no admin, no upgrade path and no way to change signers, threshold or a cast vote.
contract Conclave {
    enum Stage {
        None,
        Voting,
        Decrypting,
        Executed,
        Rejected
    }

    struct Proposal {
        address proposer;
        address to;
        uint64 deadline;
        Stage stage;
        uint8 voters;
        euint64 amount;
        euint8 yes;
        ebool passed;
        euint64 transferred;
        string memo;
    }

    uint8 public constant MIN_SIGNERS = 2;
    uint8 public constant MAX_SIGNERS = 7;
    uint64 public constant MIN_VOTING_PERIOD = 1 minutes;
    uint64 public constant MAX_VOTING_PERIOD = 30 days;

    IERC7984 public immutable token;
    uint8 public immutable threshold;
    string public name;

    address[] private _signers;
    mapping(address => bool) public isSigner;

    uint256 public proposalCount;
    mapping(uint256 => Proposal) private _proposals;
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    mapping(uint256 => mapping(address => ebool)) private _votes;

    event Proposed(uint256 indexed id, address indexed proposer, address indexed to, uint64 deadline, string memo);
    event Voted(uint256 indexed id, address indexed signer);
    event Closed(uint256 indexed id, ebool passedHandle);
    event Finalized(uint256 indexed id, bool passed);
    event BalanceShared(address indexed signer);

    error InvalidSignerCount(uint256 count);
    error InvalidSigner(address signer);
    error DuplicateSigner(address signer);
    error InvalidThreshold(uint8 threshold, uint256 signerCount);
    error NotSigner(address account);
    error InvalidRecipient();
    error InvalidVotingPeriod(uint64 votingPeriod);
    error UnknownProposal(uint256 id);
    error WrongStage(uint256 id, Stage current);
    error VotingEnded(uint256 id, uint64 deadline);
    error VotingStillOpen(uint256 id, uint64 deadline);
    error AlreadyVoted(uint256 id, address signer);

    modifier onlySigner() {
        if (!isSigner[msg.sender]) revert NotSigner(msg.sender);
        _;
    }

    constructor(IERC7984 token_, address[] memory signers_, uint8 threshold_, string memory name_) {
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());

        uint256 n = signers_.length;
        if (n < MIN_SIGNERS || n > MAX_SIGNERS) revert InvalidSignerCount(n);
        if (threshold_ == 0 || threshold_ > n) revert InvalidThreshold(threshold_, n);
        if (address(token_) == address(0)) revert InvalidRecipient();

        for (uint256 i = 0; i < n; i++) {
            address s = signers_[i];
            if (s == address(0)) revert InvalidSigner(s);
            if (isSigner[s]) revert DuplicateSigner(s);
            isSigner[s] = true;
            _signers.push(s);
        }

        token = token_;
        threshold = threshold_;
        name = name_;
    }

    // ---------------------------------------------------------------------
    // Writes
    // ---------------------------------------------------------------------

    /// @notice Propose an encrypted payment. The recipient and memo are public, the amount is not.
    function propose(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        string calldata memo,
        uint64 votingPeriod
    ) external onlySigner returns (uint256 id) {
        if (to == address(0) || to == address(this)) revert InvalidRecipient();
        if (votingPeriod < MIN_VOTING_PERIOD || votingPeriod > MAX_VOTING_PERIOD) {
            revert InvalidVotingPeriod(votingPeriod);
        }

        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowThis(amount);
        _allowSigners(amount);

        euint8 yes = FHE.asEuint8(0);
        FHE.allowThis(yes);

        id = ++proposalCount;
        uint64 deadline = uint64(block.timestamp) + votingPeriod;

        Proposal storage p = _proposals[id];
        p.proposer = msg.sender;
        p.to = to;
        p.deadline = deadline;
        p.stage = Stage.Voting;
        p.amount = amount;
        p.yes = yes;
        p.memo = memo;

        emit Proposed(id, msg.sender, to, deadline, memo);
    }

    /// @notice Cast an encrypted Approve (true) or Reject (false). One vote per signer, final.
    function vote(uint256 id, externalEbool encryptedApprove, bytes calldata inputProof) external onlySigner {
        Proposal storage p = _requireStage(id, Stage.Voting);
        if (block.timestamp >= p.deadline) revert VotingEnded(id, p.deadline);
        if (hasVoted[id][msg.sender]) revert AlreadyVoted(id, msg.sender);

        ebool approve = FHE.fromExternal(encryptedApprove, inputProof);
        euint8 yes = FHE.add(p.yes, FHE.select(approve, FHE.asEuint8(1), FHE.asEuint8(0)));
        FHE.allowThis(yes);
        p.yes = yes;

        // Only the voter can read back their own vote (user decryption also needs the contract on the ACL).
        // Nobody can read the running tally.
        FHE.allowThis(approve);
        FHE.allow(approve, msg.sender);
        _votes[id][msg.sender] = approve;

        hasVoted[id][msg.sender] = true;
        p.voters += 1;

        emit Voted(id, msg.sender);
    }

    /// @notice Once every signer has voted, or the deadline has passed, compare the encrypted tally
    ///         with the threshold and mark only the pass/fail bit for public decryption.
    ///         Signers who did not vote count as Reject. Anyone may call it.
    /// @dev Who voted is already public through `hasVoted` and the `Voted` event, so closing early
    ///      when everyone has voted reveals nothing new.
    function close(uint256 id) external {
        Proposal storage p = _requireStage(id, Stage.Voting);
        if (block.timestamp < p.deadline && p.voters < _signers.length) {
            revert VotingStillOpen(id, p.deadline);
        }

        ebool passed = FHE.ge(p.yes, threshold);
        FHE.allowThis(passed);
        FHE.makePubliclyDecryptable(passed);
        p.passed = passed;
        p.stage = Stage.Decrypting;

        emit Closed(id, passed);
    }

    /// @notice Settle with the KMS-signed decryption of this proposal's pass/fail bit.
    ///         Pays the recipient only if it passed. Can run once.
    function finalize(uint256 id, bytes calldata cleartexts, bytes calldata decryptionProof) external {
        Proposal storage p = _requireStage(id, Stage.Decrypting);

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(p.passed);
        FHE.checkSignatures(handles, cleartexts, decryptionProof);

        bool passed = abi.decode(cleartexts, (bool));

        if (passed) {
            p.stage = Stage.Executed;
            FHE.allowTransient(p.amount, address(token));
            euint64 transferred = token.confidentialTransfer(p.to, p.amount);
            FHE.allowThis(transferred);
            _allowSigners(transferred);
            p.transferred = transferred;
        } else {
            p.stage = Stage.Rejected;
        }

        emit Finalized(id, passed);
    }

    /// @notice Let a signer decrypt the treasury's current encrypted balance.
    function shareBalance() external onlySigner {
        euint64 balance = token.confidentialBalanceOf(address(this));
        FHE.allow(balance, msg.sender);
        emit BalanceShared(msg.sender);
    }

    // ---------------------------------------------------------------------
    // Reads
    // ---------------------------------------------------------------------

    function signers() external view returns (address[] memory) {
        return _signers;
    }

    function getProposal(
        uint256 id
    )
        external
        view
        returns (
            address proposer,
            address to,
            uint64 deadline,
            Stage stage,
            uint8 voters,
            euint64 amount,
            ebool passed,
            euint64 transferred,
            string memory memo
        )
    {
        Proposal storage p = _proposals[id];
        if (p.stage == Stage.None) revert UnknownProposal(id);
        return (p.proposer, p.to, p.deadline, p.stage, p.voters, p.amount, p.passed, p.transferred, p.memo);
    }

    /// @notice Encrypted handle of the running Approve count. Only this contract is allowed on it,
    ///         so nobody, signers included, can ever decrypt it.
    function tallyHandle(uint256 id) external view returns (euint8) {
        Proposal storage p = _proposals[id];
        if (p.stage == Stage.None) revert UnknownProposal(id);
        return p.yes;
    }

    /// @notice Encrypted handle of a signer's own vote. Only that signer is allowed to decrypt it.
    function voteOf(uint256 id, address signer) external view returns (ebool) {
        return _votes[id][signer];
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _requireStage(uint256 id, Stage expected) private view returns (Proposal storage p) {
        p = _proposals[id];
        if (p.stage == Stage.None) revert UnknownProposal(id);
        if (p.stage != expected) revert WrongStage(id, p.stage);
    }

    function _allowSigners(euint64 handle) private {
        uint256 n = _signers.length;
        for (uint256 i = 0; i < n; i++) {
            FHE.allow(handle, _signers[i]);
        }
    }
}
