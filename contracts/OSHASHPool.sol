// SPDX-License-Identifier: BSL-1.1
pragma solidity ^0.8.20;

/**
 * OSHASHPool — Reward Pool for Flower-Score Holders
 *
 * Owner deposits OSHASH tokens into the pool.
 * Users claim OSHASH proportional to their off-chain Flower Score points.
 *
 * Score attestation is signed by the trusted SIGNER (system wallet).
 * Each (user, nonce) can only be claimed once.
 *
 * Reward formula:
 *     reward = points * rewardPerPoint
 *
 * License: BSL-1.1 | (c) 2024-2026 Sebastian Kläy
 */

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract OSHASHPool {
    // ── Storage ──
    IERC20  public immutable oshash;          // OSHASH token (Base): 0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07
    address public owner;                     // pool admin (can deposit / set rate / set signer)
    address public signer;                    // trusted backend signer for score attestations
    uint256 public rewardPerPoint;            // OSHASH (in wei, 18 decimals) per 1 Flower Point
    uint256 public totalClaimed;              // lifetime OSHASH paid out

    mapping(address => uint256) public claimedPoints; // total points already redeemed by user
    mapping(bytes32 => bool)    public usedNonce;     // anti-replay for signed claims

    // ── Events ──
    event Deposited(address indexed from, uint256 amount);
    event Claimed(address indexed user, uint256 points, uint256 amount, bytes32 nonce);
    event RewardPerPointUpdated(uint256 oldRate, uint256 newRate);
    event SignerUpdated(address oldSigner, address newSigner);
    event OwnerTransferred(address oldOwner, address newOwner);
    event Withdrawn(address indexed to, uint256 amount);

    // ── Modifiers ──
    modifier onlyOwner() {
        require(msg.sender == owner, "OSHASHPool: not owner");
        _;
    }

    // ── Constructor ──
    constructor(address _oshash, address _signer, uint256 _rewardPerPoint) {
        require(_oshash != address(0), "OSHASHPool: zero token");
        require(_signer != address(0), "OSHASHPool: zero signer");
        oshash = IERC20(_oshash);
        owner = msg.sender;
        signer = _signer;
        rewardPerPoint = _rewardPerPoint; // e.g. 1e16 = 0.01 OSHASH per point
    }

    // ── Admin ──

    /// Owner deposits OSHASH into the pool. Must approve first.
    function deposit(uint256 amount) external {
        require(amount > 0, "OSHASHPool: zero amount");
        require(oshash.transferFrom(msg.sender, address(this), amount), "OSHASHPool: transfer failed");
        emit Deposited(msg.sender, amount);
    }

    function setRewardPerPoint(uint256 newRate) external onlyOwner {
        emit RewardPerPointUpdated(rewardPerPoint, newRate);
        rewardPerPoint = newRate;
    }

    function setSigner(address newSigner) external onlyOwner {
        require(newSigner != address(0), "OSHASHPool: zero signer");
        emit SignerUpdated(signer, newSigner);
        signer = newSigner;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "OSHASHPool: zero owner");
        emit OwnerTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// Emergency drain — owner only.
    function withdraw(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "OSHASHPool: zero to");
        require(oshash.transfer(to, amount), "OSHASHPool: transfer failed");
        emit Withdrawn(to, amount);
    }

    // ── Claim ──

    /**
     * Claim OSHASH with a signed score attestation.
     *
     * The signer attests off-chain that `user` has earned a cumulative `totalPoints`.
     * On-chain we only pay the delta vs. already-claimed points → no double-spend.
     *
     * Message hash:
     *   keccak256(abi.encodePacked(address(this), block.chainid, user, totalPoints, nonce, deadline))
     * Wrapped in the standard Ethereum Signed Message prefix.
     */
    function claim(
        uint256 totalPoints,
        bytes32 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external {
        require(block.timestamp <= deadline, "OSHASHPool: expired");
        require(!usedNonce[nonce], "OSHASHPool: nonce used");

        bytes32 msgHash = keccak256(
            abi.encodePacked(address(this), block.chainid, msg.sender, totalPoints, nonce, deadline)
        );
        bytes32 ethHash = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", msgHash));
        require(_recover(ethHash, signature) == signer, "OSHASHPool: bad signature");

        uint256 already = claimedPoints[msg.sender];
        require(totalPoints > already, "OSHASHPool: nothing to claim");
        uint256 newPoints = totalPoints - already;
        uint256 amount = newPoints * rewardPerPoint;
        require(amount > 0, "OSHASHPool: zero reward");
        require(oshash.balanceOf(address(this)) >= amount, "OSHASHPool: insufficient pool");

        usedNonce[nonce] = true;
        claimedPoints[msg.sender] = totalPoints;
        totalClaimed += amount;

        require(oshash.transfer(msg.sender, amount), "OSHASHPool: transfer failed");
        emit Claimed(msg.sender, newPoints, amount, nonce);
    }

    // ── Views ──

    function poolBalance() external view returns (uint256) {
        return oshash.balanceOf(address(this));
    }

    function claimableAmount(address user, uint256 totalPoints) external view returns (uint256) {
        if (totalPoints <= claimedPoints[user]) return 0;
        return (totalPoints - claimedPoints[user]) * rewardPerPoint;
    }

    // ── Internal: ECDSA recover ──
    function _recover(bytes32 hash, bytes calldata sig) internal pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8   v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) return address(0);
        return ecrecover(hash, v, s, r);
    }
}
